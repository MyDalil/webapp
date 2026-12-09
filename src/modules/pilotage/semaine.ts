import 'server-only'
import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import type { ActionDef } from '@/platform/actions/types'
import { payload } from '@/platform/http'
import { SITE, TEAM, layout, paragraphs, send } from '@/platform/mail'
import { notifyStaff } from '@/platform/telegram/notify'
import { jourText, semaineText, hasActivity, type Periode, type Semaine } from './semaineText'

/**
 * Rapport de la semaine (7 déc. 2026, décision de Rad) : « Qu’est-ce qui s’est passé sur notre site ? ».
 * À la demande (action `rapport_de_la_semaine`, Telegram, WhatsApp, /admin, IA par MCP) et une fois par semaine
 * (nuit du dimanche, tâche `rapport-semaine`), envoyé seulement s’il s’est passé quelque chose.
 * Données déjà dans Neon, aucun service tiers, aucun suivi de personne : chiffres agrégés seulement.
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

async function periode(p: Payload, from: Date, to: Date): Promise<Periode> {
  const a = from.toISOString()
  const b = to.toISOString()
  const exec = (q: unknown) => (p.db as unknown as Db).drizzle.execute(q)
  const created = (collection: string, extra?: unknown) =>
    safe(async () => (await p.count({ collection: collection as never, overrideAccess: true, where: { and: [{ createdAt: { greater_than_equal: a } }, { createdAt: { less_than: b } }, ...(extra ? [extra] : [])] } as never })).totalDocs)
  const [m, membres, abonnes, contributions, candidatures, messages, signalements, rendezVous, annonces, erreurs, erreursNouvelles, iaMicros] = await Promise.all([
    safe(async () => (await exec(sql`SELECT COALESCE(SUM(views),0)::int AS v, COALESCE(SUM(calls+whatsapp+directions),0)::int AS c, COALESCE(SUM(leads),0)::int AS l, COALESCE(SUM(shares),0)::int AS s FROM metrics_daily WHERE day >= ${a} AND day < ${b}`)).rows[0]),
    created('members'),
    created('subscribers'),
    created('submissions', { kind: { equals: 'contribution' } }),
    created('submissions', { kind: { equals: 'application' } }),
    created('submissions', { kind: { not_in: ['contribution', 'application'] } }),
    created('signalements'),
    created('appointments'),
    created('classifieds'),
    safe(async () => (await p.count({ collection: 'error-logs' as never, overrideAccess: true, where: { and: [{ lastSeen: { greater_than_equal: a } }, { lastSeen: { less_than: b } }] } as never })).totalDocs),
    safe(async () => (await p.count({ collection: 'error-logs' as never, overrideAccess: true, where: { and: [{ firstSeen: { greater_than_equal: a } }, { firstSeen: { less_than: b } }] } as never })).totalDocs),
    safe(async () => Number((await exec(sql`SELECT COALESCE(SUM(cost_micros),0)::bigint AS s FROM ai_usage WHERE created_at >= ${a} AND created_at < ${b}`)).rows[0]?.s ?? 0)),
  ])
  return {
    vues: m ? Number(m.v) : null,
    contacts: m ? Number(m.c) : null,
    demandes: m ? Number(m.l) : null,
    partages: m ? Number(m.s) : null,
    membres, abonnes, contributions, candidatures, messages, signalements, rendezVous, annonces, erreurs, erreursNouvelles, iaMicros,
  }
}

/** Nom lisible d’une fiche, quel que soit le métier (le socle des chiffres ne connaît que la collection et l’id). */
function label(doc: Record<string, unknown> | null): string | null {
  if (!doc) return null
  for (const k of ['name', 'title', 'nom', 'titre']) if (typeof doc[k] === 'string' && doc[k]) return String(doc[k])
  return null
}

export async function gatherSemaine(p: Payload, now = Date.now()): Promise<Semaine> {
  const to = new Date(now)
  const from = new Date(now - 7 * DAY)
  const before = new Date(now - 14 * DAY)
  const exec = (q: unknown) => (p.db as unknown as Db).drizzle.execute(q)
  const [cette, precedente, top, misses, erreursTop] = await Promise.all([
    periode(p, from, to),
    periode(p, before, from),
    safe(async () => {
      const { rows } = await exec(sql`SELECT target_collection AS c, target_id AS id, SUM(views)::int AS v, SUM(calls+whatsapp+directions+leads)::int AS k FROM metrics_daily WHERE day >= ${from.toISOString()} AND day < ${to.toISOString()} GROUP BY 1, 2 ORDER BY v DESC, k DESC LIMIT 5`)
      return Promise.all(
        rows.map(async (r) => {
          const doc = await safe(async () => (await p.findByID({ collection: String(r.c) as never, id: String(r.id), depth: 0, overrideAccess: true })) as unknown as Record<string, unknown>)
          return { nom: label(doc) ?? `${r.c} ${r.id}`, vues: Number(r.v), contacts: Number(r.k) }
        }),
      )
    }),
    safe(async () => (await exec(sql`SELECT q, count FROM search_misses WHERE last_at >= ${from.toISOString()} ORDER BY count DESC, last_at DESC LIMIT 5`)).rows.map((r) => ({ q: String(r.q), count: Number(r.count) }))),
    safe(async () => (await p.find({ collection: 'error-logs' as never, overrideAccess: true, depth: 0, limit: 3, sort: '-count', where: { lastSeen: { greater_than_equal: from.toISOString() } } as never })).docs.map((d) => ({ message: String((d as { message?: string }).message ?? '').slice(0, 120), count: Number((d as { count?: number }).count ?? 1) }))),
  ])
  return { du: from.toISOString(), au: to.toISOString(), cette, precedente, fichesVues: top ?? null, recherchesSansResultat: misses ?? null, erreursTop: erreursTop ?? null }
}

/** Nuit du dimanche : rapport envoyé à l’équipe (Telegram + email) seulement s’il s’est passé quelque chose. */
export async function weeklyReport(p: Payload, now = Date.now()) {
  const s = await gatherSemaine(p, now)
  if (!hasActivity(s)) return { envoye: false, raison: 'semaine sans activité' }
  const texte = semaineText(s)
  await notifyStaff(texte).catch(() => {})
  await send(TEAM, 'DALIL — ce qui s’est passé cette semaine', layout('Rapport de la semaine.', paragraphs(texte))).catch(() => {})
  return { envoye: true }
}

/**
 * Chaque nuit (tâche `chiffres-du-jour`, même passe que la sauvegarde, base déjà réveillée) : les chiffres de la veille
 * sur Telegram, seulement s’il s’est passé quelque chose. Comptages légers, aucun email, aucune IA.
 */
export async function dailyFigures(p: Payload, now = Date.now()) {
  const from = new Date(now - DAY)
  const texte = jourText(await periode(p, from, new Date(now)), from.toISOString())
  if (!texte) return { envoye: false, raison: 'journée sans activité' }
  await notifyStaff(`${texte}\n${SITE}/admin`)
  return { envoye: true }
}

export const semaineActions: ActionDef[] = [
  {
    name: 'rapport_de_la_semaine',
    title: 'Ce qui s’est passé sur le site',
    description:
      'Répond à « Qu’est-ce qui s’est passé sur notre site ? » : les 7 derniers jours comparés aux 7 précédents — vues des fiches et contacts (appels, WhatsApp, itinéraires, demandes), fiches les plus vues, recherches sans résultat (ce que les visiteurs cherchent et que DALIL n’a pas), nouveaux membres et abonnés, contributions, messages, signalements, rendez-vous, annonces, erreurs du site, coût de l’IA. Termine par ce qu’il faut faire. Lecture seule. Envoyé aussi chaque dimanche, seulement si la semaine a eu de l’activité.',
    module: 'pilotage',
    access: 'staff',
    readOnly: true,
    input: { type: 'object', properties: {} },
    run: async () => {
      const s = await gatherSemaine(await payload())
      return { summary: semaineText(s), semaine: s }
    },
  },
]
