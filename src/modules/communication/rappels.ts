import 'server-only'
import type { Payload } from 'payload'
import type { ActionDef } from '@/platform/actions/types'
import { payload as getPayload } from '@/platform/http'
import { notifyStaff } from '@/platform/telegram/notify'
import { requireRole, OpsError } from '@/platform/ops/context'

type Reminder = { id: number; texte: string; echeance: string; statut: string; auteur?: string | null }

/** « 2026-12-12 », « 12/12/2026 » ou une date ISO → ISO ; sinon null. */
export function parseDue(v: string): string | null {
  const s = v.trim()
  const fr = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  const d = fr ? new Date(`${fr[3]}-${fr[2].padStart(2, '0')}-${fr[1].padStart(2, '0')}T08:00:00Z`) : new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T08:00:00Z` : s)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

/** Tâche quotidienne : envoie à l’équipe les rappels arrivés à échéance, puis les marque envoyés. */
export async function sendDueReminders(payload: Payload) {
  const { docs } = await payload.find({ collection: 'rappels', where: { and: [{ statut: { equals: 'a_envoyer' } }, { echeance: { less_than_equal: new Date().toISOString() } }] }, limit: 50, depth: 0, overrideAccess: true })
  for (const r of docs as unknown as Reminder[]) {
    await notifyStaff(`⏰ Rappel${r.auteur ? ` (demandé par ${r.auteur})` : ''} : ${r.texte}`)
    await payload.update({ collection: 'rappels', id: r.id, data: { statut: 'envoye', envoyeLe: new Date().toISOString() }, depth: 0, overrideAccess: true })
  }
  return { envoyes: docs.length }
}

const day = (iso: string) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' }).format(new Date(iso))

export const reminderActions: ActionDef[] = [
  {
    name: 'programmer_rappel',
    title: 'Programmer un rappel',
    description: 'Programme un rappel pour l’équipe : il arrive sur Telegram à Rad et Saïd la nuit qui suit la date choisie. Exemple : « relance-moi dans 7 jours pour le bilan des coûts ». Date au format AAAA-MM-JJ ou JJ/MM/AAAA, ou un nombre de jours.',
    module: 'communication',
    access: 'staff',
    readOnly: false,
    input: { type: 'object', required: ['texte'], properties: { texte: { type: 'string' }, date: { type: 'string', description: 'AAAA-MM-JJ ou JJ/MM/AAAA.' }, dans_jours: { type: 'number', description: 'Ou : nombre de jours à partir d’aujourd’hui.' } } },
    run: async (input: { texte: string; date?: string; dans_jours?: number }, ctx) => {
      requireRole(ctx, 'staff')
      if (!input.texte?.trim()) throw new OpsError('Texte du rappel manquant.')
      const due = input.date ? parseDue(input.date) : input.dans_jours && input.dans_jours > 0 ? new Date(Date.now() + input.dans_jours * 86_400_000).toISOString() : null
      if (!due) throw new OpsError('Date manquante ou illisible : donnez AAAA-MM-JJ, JJ/MM/AAAA ou un nombre de jours.')
      const p = await getPayload()
      const auteur = ctx.principal.kind === 'staff' ? ctx.principal.name : null
      const doc = (await p.create({ collection: 'rappels', data: { texte: input.texte.trim(), echeance: due, statut: 'a_envoyer', auteur }, depth: 0, overrideAccess: true })) as unknown as Reminder
      return { id: doc.id, texte: doc.texte, envoi: `nuit du ${day(due)} (Telegram)` }
    },
  },
  {
    name: 'lister_rappels',
    title: 'Rappels programmés',
    description: 'Liste les rappels de l’équipe encore à envoyer, du plus proche au plus lointain.',
    module: 'communication',
    access: 'staff',
    readOnly: true,
    input: { type: 'object', properties: {} },
    run: async (_input: Record<string, never>, ctx) => {
      requireRole(ctx, 'staff')
      const p = await getPayload()
      const { docs } = await p.find({ collection: 'rappels', where: { statut: { equals: 'a_envoyer' } }, sort: 'echeance', limit: 30, depth: 0, overrideAccess: true })
      return { rappels: (docs as unknown as Reminder[]).map((r) => ({ id: r.id, texte: r.texte, date: day(r.echeance), auteur: r.auteur ?? null })) }
    },
  },
  {
    name: 'annuler_rappel',
    title: 'Annuler un rappel',
    description: 'Annule un rappel encore à envoyer (numéro donné par lister_rappels).',
    module: 'communication',
    access: 'staff',
    readOnly: false,
    input: { type: 'object', required: ['id'], properties: { id: { type: 'number' } } },
    run: async (input: { id: number }, ctx) => {
      requireRole(ctx, 'staff')
      const p = await getPayload()
      await p.update({ collection: 'rappels', id: input.id, data: { statut: 'annule' }, depth: 0, overrideAccess: true })
      return { annule: input.id }
    },
  },
]
