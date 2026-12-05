import 'server-only'
import type { Payload } from 'payload'
import type { ActionContext, ActionDef } from '@/platform/actions/types'
import { ActionError } from '@/platform/actions'
import { payload } from '@/platform/http'
import { TEAM, layout, paragraphs, send } from '@/platform/mail'
import { hit } from '@/platform/security/rateLimit'
import { notifyStaff } from '@/platform/telegram/notify'
import { importCosts } from './imports'
import { CATEGORIES, DEVISES, monthLabel, monthOf, monthReport, previousMonth, reportText, type Depense } from './report'

/**
 * Finance (5 déc. 2026) — mêmes outils pour Telegram, WhatsApp, toute IA (MCP) et /admin.
 * noter_depense : l’IA prépare (dépense « proposée ») ; Rad ou Saïd valident d’un clic signé (valider_depense).
 * Une dépense récurrente se déclare une fois. Rapport mensuel le 1er (Telegram + email).
 */
const SLUG = 'depenses'
const MONTH = { type: 'string', pattern: '^\\d{4}-\\d{2}$', description: 'Mois AAAA-MM (défaut : mois en cours).' }

const staffOf = (ctx: ActionContext) => {
  if (ctx.principal.kind !== 'staff') throw new ActionError('forbidden', 'Réservé à l’équipe DALIL.')
  return ctx.principal
}

async function rowsFor(p: Payload): Promise<Depense[]> {
  const r = await p.find({ collection: SLUG as never, where: { statut: { equals: 'validee' } } as never, limit: 5000, depth: 0, overrideAccess: true, pagination: false, select: { libelle: true, montant: true, devise: true, date: true, categorie: true, recurrence: true, fin: true, statut: true } as never })
  return r.docs as unknown as Depense[]
}

/** Rapport d’un mois, avec la comparaison au mois précédent. */
export async function financeReport(p: Payload, month: string) {
  const rows = await rowsFor(p)
  const prev = previousMonth(new Date(`${month}-15T00:00:00Z`))
  const r = monthReport(rows, month)
  return { rapport: r, texte: reportText(r, monthReport(rows, prev)) }
}

/**
 * Tâche quotidienne (engagement daté) : du 1er au 3 du mois, import des coûts du mois écoulé (mis à jour s’il change) ;
 * le 1er, une seule fois, rapport à l’équipe (Telegram + email).
 */
export async function monthlyFinance(p: Payload, now = new Date()): Promise<{ statut: string; import?: unknown }> {
  if (now.getUTCDate() > 3) return { statut: 'hors période (1er au 3 du mois)' }
  const month = previousMonth(now)
  const imported = await importCosts(p, month)
  if ((await hit('finance-rapport', month, 1, 40 * 86_400).catch(() => 1)) > 0) return { statut: 'coûts mis à jour ; rapport déjà envoyé', import: imported }
  const { texte } = await financeReport(p, month)
  const vercel = imported.vercel === 'jeton absent' ? '\nCoûts Vercel non importés : jeton de facturation absent (VERCEL_BILLING_TOKEN).' : ''
  await notifyStaff(`${texte}${vercel}`)
  await send(TEAM, `DALIL — dépenses de ${monthLabel(month)}`, layout(`Dépenses de ${monthLabel(month)}.`, paragraphs(`${texte}${vercel}`))).catch(() => {})
  return { statut: 'rapport envoyé', import: imported }
}

type Noter = { libelle: string; montant: number; devise?: string; date?: string; categorie?: string; fournisseur?: string; recurrence?: 'aucune' | 'mensuelle' | 'annuelle'; fin?: string; note?: string }

export const financeActions: ActionDef[] = [
  {
    name: 'noter_depense',
    title: 'Noter une dépense',
    description: 'Prépare une dépense dictée ou écrite (montant, devise, libellé, catégorie). Récurrente : recurrence « mensuelle » ou « annuelle », déclarée une seule fois, comptée chaque période jusqu’à « fin ». Rien n’est compté avant le clic de Rad ou Saïd (valider_depense, demandé automatiquement).',
    module: 'platform',
    access: 'staff',
    readOnly: false,
    input: {
      type: 'object',
      required: ['libelle', 'montant'],
      properties: {
        libelle: { type: 'string', minLength: 2, maxLength: 160 },
        montant: { type: 'number', minimum: 0 },
        devise: { type: 'string', enum: [...DEVISES], description: 'Défaut : EUR.' },
        date: { type: 'string', description: 'Date AAAA-MM-JJ (défaut : aujourd’hui ; début si récurrente).' },
        categorie: { type: 'string', enum: CATEGORIES.map((c) => c.value) },
        fournisseur: { type: 'string', maxLength: 80 },
        recurrence: { type: 'string', enum: ['aucune', 'mensuelle', 'annuelle'] },
        fin: { type: 'string', description: 'Fin d’une récurrente, AAAA-MM-JJ.' },
        note: { type: 'string', maxLength: 1000 },
      },
    },
    run: async (i: Noter, ctx) => {
      const me = staffOf(ctx)
      const date = i.date && !Number.isNaN(Date.parse(i.date)) ? new Date(i.date).toISOString() : new Date().toISOString()
      const doc = (await (await payload()).create({
        collection: SLUG as never,
        depth: 0,
        overrideAccess: true,
        data: { libelle: i.libelle.trim(), montant: i.montant, devise: i.devise ?? 'EUR', date, categorie: i.categorie ?? 'autre', fournisseur: i.fournisseur ?? null, recurrence: i.recurrence ?? 'aucune', fin: i.fin ?? null, note: [i.note, `Préparée par ${me.name} (${ctx.channel}).`].filter(Boolean).join('\n'), statut: 'proposee', source: 'conversation' } as never,
      })) as unknown as { id: number; libelle: string }
      const rec = i.recurrence && i.recurrence !== 'aucune' ? ` (${i.recurrence})` : ''
      return { summary: `Dépense n° ${doc.id} préparée : ${doc.libelle}, ${i.montant} ${i.devise ?? 'EUR'}${rec}. À valider.`, id: doc.id, aConfirmer: { name: 'valider_depense', input: { id: doc.id }, titre: `Valider la dépense « ${doc.libelle} »` } }
    },
  },
  {
    name: 'valider_depense',
    title: 'Valider une dépense',
    description: 'Valide une dépense préparée par l’IA : elle compte dans les rapports. Réservé à Rad ou Saïd (clic signé).',
    module: 'platform',
    access: 'admin',
    readOnly: false,
    input: { type: 'object', required: ['id'], properties: { id: { type: 'integer', minimum: 1 } } },
    run: async (i: { id: number }) => {
      const p = await payload()
      const d = (await p.findByID({ collection: SLUG as never, id: i.id, depth: 0, overrideAccess: true }).catch(() => null)) as { statut?: string; libelle?: string } | null
      if (!d) throw new ActionError('not_found', `Dépense n° ${i.id} introuvable.`)
      if (d.statut === 'validee') return { summary: `Dépense n° ${i.id} déjà validée.` }
      await p.update({ collection: SLUG as never, id: i.id, data: { statut: 'validee' } as never, depth: 0, overrideAccess: true })
      return { summary: `Dépense validée : ${d.libelle} (n° ${i.id}).` }
    },
  },
  {
    name: 'arreter_depense',
    title: 'Arrêter une dépense récurrente',
    description: 'Arrête une dépense récurrente à la fin du mois en cours (abonnement résilié). Réservé à Rad ou Saïd (clic signé).',
    module: 'platform',
    access: 'admin',
    readOnly: false,
    input: { type: 'object', required: ['id'], properties: { id: { type: 'integer', minimum: 1 } } },
    run: async (i: { id: number }) => {
      const p = await payload()
      const now = new Date()
      const fin = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).toISOString()
      const d = (await p.update({ collection: SLUG as never, id: i.id, data: { fin } as never, depth: 0, overrideAccess: true })) as unknown as { libelle: string }
      return { summary: `« ${d.libelle} » s’arrête le ${fin.slice(0, 10)}.` }
    },
  },
  {
    name: 'rapport_financier',
    title: 'Rapport financier',
    description: 'Dépenses d’un mois : total par devise, par catégorie, récurrentes, évolution sur un mois. Lecture seule.',
    module: 'platform',
    access: 'admin',
    readOnly: true,
    input: { type: 'object', properties: { mois: MONTH } },
    run: async (i: { mois?: string }) => {
      const month = i.mois ?? monthOf(new Date())
      const { rapport, texte } = await financeReport(await payload(), month)
      return { summary: texte, ...rapport }
    },
  },
  {
    name: 'lister_depenses',
    title: 'Dépenses enregistrées',
    description: 'Liste les dépenses (dernières d’abord) : récurrentes en cours, ou proposées en attente de validation. Lecture seule.',
    module: 'platform',
    access: 'admin',
    readOnly: true,
    input: { type: 'object', properties: { filtre: { type: 'string', enum: ['toutes', 'recurrentes', 'a-valider'], description: 'Défaut : toutes.' } } },
    run: async (i: { filtre?: 'toutes' | 'recurrentes' | 'a-valider' }) => {
      const where = i.filtre === 'recurrentes' ? { recurrence: { not_equals: 'aucune' } } : i.filtre === 'a-valider' ? { statut: { equals: 'proposee' } } : {}
      const r = await (await payload()).find({ collection: SLUG as never, where: where as never, sort: '-date', limit: 50, depth: 0, overrideAccess: true })
      return { total: r.totalDocs, depenses: (r.docs as unknown as (Depense & { id: number; fournisseur?: string })[]).map((d) => ({ id: d.id, libelle: d.libelle, montant: d.montant, devise: d.devise, date: d.date?.slice(0, 10), categorie: d.categorie, recurrence: d.recurrence, fin: d.fin?.slice(0, 10) ?? null, statut: d.statut })) }
    },
  },
  {
    name: 'importer_couts',
    title: 'Importer les coûts Vercel et IA',
    description: 'Importe tout de suite les coûts du mois écoulé et du mois en cours (Vercel : facturation officielle ; IA : journal interne). Fait automatiquement le 1er du mois. Réservé à Rad ou Saïd (clic signé).',
    module: 'platform',
    access: 'admin',
    readOnly: false,
    input: { type: 'object', properties: { confirmer: { type: 'boolean' } } },
    run: async () => {
      const p = await payload()
      const now = new Date()
      const results = [await importCosts(p, previousMonth(now)), await importCosts(p, monthOf(now))]
      return { summary: results.map((r) => `${monthLabel(r.mois)} : IA ${r.ia} USD ; Vercel ${typeof r.vercel === 'number' ? `${r.vercel} service(s)` : r.vercel}`).join('\n'), imports: results }
    },
  },
]
