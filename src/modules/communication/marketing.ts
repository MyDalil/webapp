import 'server-only'
import type { Payload } from 'payload'
import type { ActionDef } from '@/platform/actions/types'
import { payload as getPayload } from '@/platform/http'
import { campaignStats } from '@/platform/mailing/track'
import { OpsError, requireRole } from '@/platform/ops/context'
import { audienceWhere, dispatchCampaign } from './Campaigns'

/**
 * Marketing (5 déc. 2026) : campagnes ciblées (abonnés confirmés), calendrier, résultats Resend.
 * L’IA programme (« À valider ») ; Rad ou Saïd valident d’un clic signé (valider_campagne). Une campagne due dans les
 * 24 h part tout de suite, programmée chez Resend à l’heure choisie ; sinon la tâche quotidienne (2 h UTC) l’envoie
 * le jour venu. Quota Resend gratuit : 100 emails par jour.
 */
type Campaign = { id: number; subject: string; title: string; body: string; sentAt?: string | null; recipients?: number | null; statutEnvoi?: string | null; programmeeLe?: string | null; cibleSources?: string | null; cibleDepuisJours?: number | null }

const DAY = 86_400_000
const find = async (p: Payload, id: number) => {
  const c = (await p.findByID({ collection: 'campaigns', id, depth: 0, overrideAccess: true }).catch(() => null)) as unknown as Campaign | null
  if (!c) throw new OpsError(`Campagne n° ${id} introuvable.`)
  return c
}

async function audienceSize(p: Payload, c: Campaign) {
  return (await p.count({ collection: 'subscribers', where: audienceWhere(c), overrideAccess: true })).totalDocs
}

/** Envoie une campagne programmée : maintenant si l’heure est passée, sinon programmée chez Resend (24 h au plus). */
async function launch(p: Payload, c: Campaign, now = Date.now()) {
  const at = c.programmeeLe ? Date.parse(c.programmeeLe) : now
  return dispatchCampaign(p, c, at > now + 60_000 ? { scheduledAt: new Date(at).toISOString() } : {})
}

/** Tâche quotidienne : campagnes programmées et validées dont l’envoi tombe dans les 26 prochaines heures. */
export async function sendDueCampaigns(p: Payload, now = Date.now()): Promise<{ envoyees: number; destinataires: number }> {
  const r = await p.find({ collection: 'campaigns', where: { and: [{ statutEnvoi: { equals: 'programmee' } }, { sentAt: { exists: false } }, { programmeeLe: { less_than: new Date(now + 26 * 3600_000).toISOString() } }] } as never, limit: 20, depth: 0, overrideAccess: true })
  let destinataires = 0
  for (const c of r.docs as unknown as Campaign[]) destinataires += await launch(p, c, now)
  return { envoyees: r.docs.length, destinataires }
}

const view = (c: Campaign) => ({ id: c.id, objet: c.subject, etape: c.statutEnvoi ?? 'brouillon', prevueLe: c.programmeeLe ?? null, envoyeeLe: c.sentAt ?? null, destinataires: c.recipients ?? null, cible: { sources: c.cibleSources || 'tous', inscritsDepuisJours: c.cibleDepuisJours ?? null } })

export const marketingActions: ActionDef[] = [
  {
    name: 'programmer_campagne',
    title: 'Programmer une campagne',
    description: 'Programme une newsletter préparée (preparer_newsletter) : date et heure d’envoi, cible (abonnés confirmés ; filtres facultatifs : formulaires d’origine, inscrits depuis N jours). Donne la taille de la cible. Rien ne part avant le clic de Rad ou Saïd (valider_campagne, demandé automatiquement).',
    module: 'communication',
    access: 'staff',
    readOnly: false,
    input: {
      type: 'object',
      required: ['id', 'date'],
      properties: {
        id: { type: 'integer', minimum: 1 },
        date: { type: 'string', description: 'Date et heure ISO 8601, ex. 2026-12-12T09:00:00+01:00 (heure d’Alger).' },
        sources: { type: 'string', maxLength: 200, description: 'Formulaires d’origine séparés par des virgules (vide : tous).' },
        inscritsDepuisJours: { type: 'integer', minimum: 1, maximum: 3650 },
      },
    },
    run: async (i: { id: number; date: string; sources?: string; inscritsDepuisJours?: number }, ctx) => {
      requireRole(ctx, 'staff')
      const at = Date.parse(i.date)
      if (Number.isNaN(at)) throw new OpsError(`Date illisible : ${i.date}.`)
      if (at < Date.now() - 5 * 60_000) throw new OpsError('Date passée : choisissez une date à venir.')
      if (at > Date.now() + 365 * DAY) throw new OpsError('Date trop lointaine (un an au plus).')
      const p = await getPayload()
      const c = await find(p, i.id)
      if (c.sentAt) throw new OpsError(`Campagne n° ${i.id} déjà envoyée le ${c.sentAt.slice(0, 10)}.`)
      const next = (await p.update({ collection: 'campaigns', id: i.id, depth: 0, overrideAccess: true, context: { dispatching: true }, data: { programmeeLe: new Date(at).toISOString(), statutEnvoi: 'a-valider', cibleSources: i.sources?.trim() || null, cibleDepuisJours: i.inscritsDepuisJours ?? null } as never })) as unknown as Campaign
      const n = await audienceSize(p, next)
      return { summary: `Campagne n° ${c.id} « ${c.subject} » prévue le ${new Date(at).toISOString().slice(0, 16).replace('T', ' ')} UTC, cible : ${n} abonné(s) confirmé(s). À valider.`, campagne: view(next), cible: n, aConfirmer: { name: 'valider_campagne', input: { id: c.id }, titre: `Valider l’envoi de « ${c.subject} » à ${n} abonné(s)` } }
    },
  },
  {
    name: 'valider_campagne',
    title: 'Valider une campagne programmée',
    description: 'Valide l’envoi d’une campagne programmée. Due dans les 24 h : envoyée tout de suite (programmée chez Resend à l’heure choisie). Sinon, envoyée le jour venu par la tâche quotidienne. Réservé à Rad ou Saïd (clic signé).',
    module: 'communication',
    access: 'admin',
    readOnly: false,
    input: { type: 'object', required: ['id'], properties: { id: { type: 'integer', minimum: 1 } } },
    run: async (i: { id: number }, ctx) => {
      requireRole(ctx, 'admin')
      const p = await getPayload()
      const c = await find(p, i.id)
      if (c.sentAt) return { summary: `Déjà envoyée le ${c.sentAt.slice(0, 10)}.` }
      if (c.statutEnvoi !== 'a-valider' && c.statutEnvoi !== 'programmee') throw new OpsError(`Campagne n° ${i.id} : étape « ${c.statutEnvoi ?? 'brouillon'} », rien à valider.`)
      const next = (await p.update({ collection: 'campaigns', id: i.id, depth: 0, overrideAccess: true, context: { dispatching: true }, data: { statutEnvoi: 'programmee' } as never })) as unknown as Campaign
      const due = !next.programmeeLe || Date.parse(next.programmeeLe) < Date.now() + DAY
      if (!due) return { summary: `Validée : « ${c.subject} » partira le ${next.programmeeLe!.slice(0, 16).replace('T', ' ')} UTC.` }
      const sent = await launch(p, next)
      return { summary: `Envoi lancé : « ${c.subject} », ${sent} email(s) acceptés par Resend${next.programmeeLe && Date.parse(next.programmeeLe) > Date.now() + 60_000 ? `, remis le ${next.programmeeLe.slice(0, 16).replace('T', ' ')} UTC` : ''}.` }
    },
  },
  {
    name: 'annuler_campagne',
    title: 'Annuler une campagne programmée',
    description: 'Annule une campagne programmée qui n’est pas encore partie. Réservé à Rad ou Saïd (clic signé).',
    module: 'communication',
    access: 'admin',
    readOnly: false,
    input: { type: 'object', required: ['id'], properties: { id: { type: 'integer', minimum: 1 } } },
    run: async (i: { id: number }, ctx) => {
      requireRole(ctx, 'admin')
      const p = await getPayload()
      const c = await find(p, i.id)
      if (c.sentAt) throw new OpsError('Déjà partie : une campagne remise à Resend ne s’annule plus ici.')
      await p.update({ collection: 'campaigns', id: i.id, depth: 0, overrideAccess: true, context: { dispatching: true }, data: { statutEnvoi: 'annulee' } as never })
      return { summary: `Annulée : « ${c.subject} ».` }
    },
  },
  {
    name: 'calendrier_marketing',
    title: 'Calendrier marketing',
    description: 'Calendrier des envois : campagnes à valider, programmées et envoyées, publications du canal Telegram programmées, sur une période (défaut : 30 jours passés et 60 à venir). Lecture seule.',
    module: 'communication',
    access: 'staff',
    readOnly: true,
    input: { type: 'object', properties: { passe: { type: 'integer', minimum: 0, maximum: 365 }, avenir: { type: 'integer', minimum: 1, maximum: 365 } } },
    run: async (i: { passe?: number; avenir?: number }) => {
      const p = await getPayload()
      const from = new Date(Date.now() - (i.passe ?? 30) * DAY).toISOString()
      const to = new Date(Date.now() + (i.avenir ?? 60) * DAY).toISOString()
      const [camps, posts] = await Promise.all([
        p.find({ collection: 'campaigns', where: { or: [{ and: [{ programmeeLe: { greater_than: from } }, { programmeeLe: { less_than: to } }] }, { sentAt: { greater_than: from } }, { statutEnvoi: { equals: 'a-valider' } }] } as never, sort: 'programmeeLe', limit: 100, depth: 0, overrideAccess: true }),
        p.find({ collection: 'telegram-posts', where: { and: [{ status: { in: ['scheduled', 'published'] } }, { scheduledAt: { greater_than: from } }, { scheduledAt: { less_than: to } }] } as never, sort: 'scheduledAt', limit: 100, depth: 0, overrideAccess: true }),
      ])
      const items = [
        ...(camps.docs as unknown as Campaign[]).map((c) => ({ date: c.sentAt ?? c.programmeeLe ?? null, canal: 'newsletter', titre: c.subject, etape: c.statutEnvoi ?? 'brouillon', id: c.id })),
        ...(posts.docs as unknown as { id: number; title: string; status: string; scheduledAt?: string }[]).map((t) => ({ date: t.scheduledAt ?? null, canal: 'telegram', titre: t.title, etape: t.status, id: t.id })),
      ].sort((a, b) => String(a.date ?? '9').localeCompare(String(b.date ?? '9')))
      const lines = items.map((x) => `${x.date ? x.date.slice(0, 16).replace('T', ' ') : 'sans date'} · ${x.canal} · ${x.titre} (${x.etape})`)
      return { summary: lines.length ? lines.join('\n') : 'Aucun envoi sur la période.', elements: items }
    },
  },
  {
    name: 'resultats_campagne',
    title: 'Résultats d’une campagne',
    description: 'Résultats d’une campagne envoyée (webhook Resend) : envoyés, délivrés, ouverts, cliqués, rebonds, plaintes, désinscriptions depuis l’envoi. Sans id : la dernière campagne envoyée. Lecture seule.',
    module: 'communication',
    access: 'staff',
    readOnly: true,
    input: { type: 'object', properties: { id: { type: 'integer', minimum: 1 } } },
    run: async (i: { id?: number }) => {
      const p = await getPayload()
      const c = i.id ? await find(p, i.id) : ((await p.find({ collection: 'campaigns', where: { sentAt: { exists: true } }, sort: '-sentAt', limit: 1, depth: 0, overrideAccess: true })).docs[0] as unknown as Campaign | undefined)
      if (!c?.sentAt) throw new OpsError(i.id ? `Campagne n° ${i.id} pas encore envoyée.` : 'Aucune campagne envoyée.')
      const s = await campaignStats(p, c.id)
      const desinscrits = (await p.count({ collection: 'subscribers', where: { unsubscribedAt: { greater_than: c.sentAt } }, overrideAccess: true })).totalDocs
      const pct = (n: number) => (s.envoyes ? `${Math.round((n / s.envoyes) * 100)} %` : '—')
      const summary = `« ${c.subject} » (${c.sentAt.slice(0, 10)}) : ${s.envoyes} envoyé(s), ${s.delivres} délivré(s), ${s.ouverts} ouvert(s) (${pct(s.ouverts)}), ${s.clics} clic(s) (${pct(s.clics)}), ${s.rebonds} rebond(s), ${s.plaintes} plainte(s), ${desinscrits} désinscription(s) depuis.`
      return { summary, campagne: view(c), resultats: { ...s, desinscrits } }
    },
  },
]
