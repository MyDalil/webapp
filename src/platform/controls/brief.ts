import type { Payload } from 'payload'

/**
 * Bilan du matin (4 déc. 2026, décision de Rad) — envoyé chaque jour à 8 h (heure d’Alger) aux destinataires
 * Telegram (Commandes ; par défaut le patron, Saïd), et à la demande par /bilan ou l’action `bilan_du_jour`.
 * Le socle ne connaît pas les métiers : comptages par nom de collection, chaque ligne protégée (« à vérifier »).
 */
type Db = { drizzle: { execute: (q: unknown) => Promise<{ rows: Record<string, unknown>[] }> } }

export type BriefCounts = {
  signalementsNouveaux: number | null
  reponsesAEnvoyer: number | null
  brouillonsAdresses: number | null
  contributions24h: number | null
  candidatures24h: number | null
  travauxEnAttente: number | null
}

async function safe<T>(f: () => Promise<T>): Promise<T | null> {
  try {
    return await f()
  } catch {
    return null
  }
}

export async function briefCounts(p: Payload, now = Date.now()): Promise<BriefCounts> {
  const since = new Date(now - 24 * 3600_000).toISOString()
  const count = (collection: string, where: unknown) => safe(async () => (await p.count({ collection: collection as never, where: where as never, overrideAccess: true })).totalDocs)
  const [signalementsNouveaux, reponsesAEnvoyer, brouillonsAdresses, contributions24h, candidatures24h, travauxEnAttente] = await Promise.all([
    count('signalements', { statut: { equals: 'brouillon' } }),
    count('signalements', { and: [{ statut: { equals: 'publie' } }, { reponseEnvoyeeAt: { exists: false } }] }),
    safe(async () => {
      const { sql } = await import('@payloadcms/db-postgres')
      const { rows } = await (p.db as unknown as Db).drizzle.execute(sql`SELECT count(*)::int AS n FROM _places_v WHERE latest = true AND version__status = 'draft'`)
      return Number(rows[0]?.n ?? 0)
    }),
    count('submissions', { and: [{ kind: { equals: 'contribution' } }, { createdAt: { greater_than: since } }] }),
    count('submissions', { and: [{ kind: { equals: 'application' } }, { createdAt: { greater_than: since } }] }),
    safe(async () => {
      const r = await p.find({ collection: 'work-threads' as never, where: { status: { equals: 'open' } } as never, limit: 50, depth: 0, overrideAccess: true, select: { pending: true } as never })
      return (r.docs as unknown as { pending?: unknown[] | null }[]).reduce((n, d) => n + (Array.isArray(d.pending) ? d.pending.length : 0), 0)
    }),
  ])
  return { signalementsNouveaux, reponsesAEnvoyer, brouillonsAdresses, contributions24h, candidatures24h, travauxEnAttente }
}

const n = (v: number | null) => (v == null ? 'à vérifier' : String(v))

/** Texte du bilan : compteurs du jour + état du site (sauvegarde, erreurs, IA). */
export function briefText(c: BriefCounts, siteSummary: string, day = new Date()): string {
  const date = day.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Algiers' })
  return [
    `Bilan DALIL — ${date}`,
    '',
    `Signalements à corriger : ${n(c.signalementsNouveaux)} · réponses à envoyer : ${n(c.reponsesAEnvoyer)}`,
    `Adresses en brouillon à publier : ${n(c.brouillonsAdresses)}`,
    `Reçu en 24 h : ${n(c.contributions24h)} contribution(s), ${n(c.candidatures24h)} candidature(s)`,
    `Confirmations en attente (fils de travail) : ${n(c.travauxEnAttente)}`,
    '',
    siteSummary,
    '',
    'Détail : /travaux · Confirmer : boutons ou liens signés · /admin',
  ].join('\n')
}
