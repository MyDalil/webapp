import 'server-only'
import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import type { ActionDef } from '@/platform/actions/types'
import { monthlyBudgetMicros } from '@/platform/ai/models'
import { financeReport } from '@/platform/finance/actions'
import { monthOf } from '@/platform/finance/report'
import { payload } from '@/platform/http'
import { listMisses } from '@/modules/recherche'
import { conseils, type Chiffres, type Conseil } from './conseils'

/**
 * Tableau de bord chiffré (5 déc. 2026) : mêmes chiffres dans /admin (en tête du tableau de bord) et par l’action
 * `tableau_de_bord` (Telegram, IA via MCP). Chaque chiffre est protégé : une lecture en échec vaut « à vérifier » (null).
 */
type Db = { drizzle: { execute: (q: unknown) => Promise<{ rows: Record<string, unknown>[] }> } }
const DAY = 86_400_000

async function safe<T>(f: () => Promise<T>): Promise<T | null> {
  try {
    return await f()
  } catch {
    return null
  }
}

export async function gatherChiffres(p: Payload, now = Date.now()): Promise<Chiffres> {
  const since30 = new Date(now - 30 * DAY).toISOString()
  const since7 = new Date(now - 7 * DAY).toISOString().slice(0, 10)
  const count = (collection: string, where: unknown = {}) => safe(async () => (await p.count({ collection: collection as never, where: where as never, overrideAccess: true })).totalDocs)
  const exec = (q: unknown) => (p.db as unknown as Db).drizzle.execute(q)
  const [fiches, fichesNouvelles30j, praticiens, prestataires, annonces, membres, membresNouveaux30j, abonnes, metrics, signalements, contributions, annoncesAControler, revendications, paiements, erreurs, depensesAValider, iaDepenseMicros, derniere, campagnesAValider, devPrOuvertes, misses, finance] = await Promise.all([
    count('places', { _status: { equals: 'published' } }),
    count('places', { and: [{ _status: { equals: 'published' } }, { createdAt: { greater_than: since30 } }] }),
    count('practitioners', { status: { equals: 'published' } }),
    count('providers', { status: { equals: 'published' } }),
    count('classifieds', { status: { equals: 'published' } }),
    count('members'),
    count('members', { createdAt: { greater_than: since30 } }),
    count('subscribers', { and: [{ confirmedAt: { exists: true } }, { unsubscribedAt: { exists: false } }] }),
    safe(async () => (await exec(sql`SELECT COALESCE(SUM(views), 0)::int AS v, COALESCE(SUM(calls + whatsapp + directions + leads), 0)::int AS c FROM metrics_daily WHERE day >= ${since7}`)).rows[0]),
    count('signalements', { statut: { equals: 'brouillon' } }),
    count('submissions', { status: { equals: 'new' } }),
    count('classifieds', { status: { equals: 'pending' } }),
    count('claims', { status: { equals: 'en_attente' } }),
    count('payments', { status: { equals: 'en_attente' } }),
    count('error-logs', { resolved: { equals: false } }),
    count('depenses', { statut: { equals: 'proposee' } }),
    safe(async () => Number((await exec(sql`SELECT COALESCE(SUM(cost_micros), 0)::bigint AS s FROM ai_usage WHERE created_at >= date_trunc('month', now())`)).rows[0]?.s ?? 0)),
    safe(async () => (await p.find({ collection: 'campaigns', where: { sentAt: { exists: true } }, sort: '-sentAt', limit: 1, depth: 0, overrideAccess: true })).docs[0] as { sentAt?: string } | undefined),
    count('campaigns', { statutEnvoi: { equals: 'a-valider' } }),
    count('demandes-dev', { statut: { equals: 'pr-ouverte' } }),
    safe(async () => (await listMisses(p, 30, 5)) as { q: string; count: number }[]),
    safe(async () => (await financeReport(p, monthOf(new Date(now)))).rapport.totaux),
  ])
  return {
    fiches, fichesNouvelles30j, praticiens, prestataires, annonces, membres, membresNouveaux30j, abonnes,
    vues7j: metrics ? Number(metrics.v) : null,
    contacts7j: metrics ? Number(metrics.c) : null,
    signalements, contributions, annoncesAControler, revendications, paiements, erreurs, depensesAValider,
    depensesMois: finance,
    iaDepenseMicros,
    iaPlafondMicros: monthlyBudgetMicros(),
    derniereCampagneJours: derniere === null ? null : derniere?.sentAt ? Math.floor((now - Date.parse(derniere.sentAt)) / DAY) : null,
    campagnesAValider, devPrOuvertes,
    recherchesSansResultat: (misses ?? []).map((m) => ({ q: String(m.q), count: Number(m.count) })),
  }
}

const n = (v: number | null) => (v == null ? 'à vérifier' : new Intl.NumberFormat('fr-FR').format(v))
const usd = (micros: number | null) => (micros == null ? 'à vérifier' : `${(micros / 1_000_000).toFixed(2)} $`)
export const money = (t: Record<string, number> | null) => (t == null ? 'à vérifier' : Object.keys(t).length ? Object.entries(t).map(([d, v]) => `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(v)} ${d}`).join(' · ') : '0')

export function tableauText(c: Chiffres, list: Conseil[]): string {
  return [
    `Contenu : ${n(c.fiches)} fiches publiées (+${n(c.fichesNouvelles30j)} en 30 j), ${n(c.praticiens)} praticiens, ${n(c.prestataires)} prestataires, ${n(c.annonces)} annonces.`,
    `Audience : ${n(c.vues7j)} vues de fiches et ${n(c.contacts7j)} contacts en 7 j ; ${n(c.membres)} membres (+${n(c.membresNouveaux30j)} en 30 j) ; ${n(c.abonnes)} abonnés newsletter.`,
    `À traiter : ${n(c.signalements)} signalements, ${n(c.contributions)} contributions, ${n(c.annoncesAControler)} annonces, ${n(c.revendications)} revendications, ${n(c.paiements)} paiements.`,
    `Argent : dépenses du mois ${money(c.depensesMois)} ; IA ${usd(c.iaDepenseMicros)} sur ${usd(c.iaPlafondMicros)}.`,
    list.length ? `\nConseils :\n${list.map((x, i) => `${i + 1}. ${x.texte}`).join('\n')}` : '\nRien d’urgent.',
  ].join('\n')
}

export const tableauActions: ActionDef[] = [
  {
    name: 'tableau_de_bord',
    title: 'Tableau de bord chiffré',
    description: 'Chiffres clés de DALIL (contenu, audience, travail en attente, dépenses, IA) et conseils classés par priorité, chacun avec la demande à faire. Après la réponse, propose le premier conseil : « Souhaites-tu que je m’en occupe ? ». Lecture seule.',
    module: 'pilotage',
    access: 'staff',
    readOnly: true,
    input: { type: 'object', properties: {} },
    run: async () => {
      const c = await gatherChiffres(await payload())
      const list = conseils(c)
      return { summary: tableauText(c, list), chiffres: c, conseils: list }
    },
  },
]
