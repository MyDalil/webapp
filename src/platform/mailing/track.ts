import { createHash } from 'crypto'
import { sql } from '@payloadcms/db-postgres'

type Db = { drizzle: { execute: (q: unknown) => Promise<{ rows: Record<string, unknown>[] }> } }
type P = { db: unknown }

/** Empreinte d’une adresse : permet de relier les événements sans garder l’adresse en clair. */
export const recipientHash = (email: string) => createHash('sha256').update(`destinataire:${email.trim().toLowerCase()}`).digest('hex').slice(0, 24)

const exec = (p: P, q: unknown) => (p.db as Db).drizzle.execute(q)

/** Une clé déjà acceptée ou délivrée n’est jamais renvoyée (nouvel essai sans doublon). */
export async function alreadyAccepted(p: P, key: string) {
  const { rows } = await exec(p, sql`SELECT status FROM email_deliveries WHERE idempotency_key = ${key} AND status IN ('accepted', 'delivered', 'delayed')`)
  return rows.length > 0
}

export async function recordAttempt(p: P, r: { key: string; subject: string; to: string; ok: boolean; providerId?: string | null; error?: string | null }) {
  await exec(p, sql`
    INSERT INTO email_deliveries (idempotency_key, subject, recipient_hash, provider_id, status, attempts, error, updated_at, created_at)
    VALUES (${r.key}, ${r.subject.slice(0, 200)}, ${recipientHash(r.to)}, ${r.providerId ?? null}, ${r.ok ? 'accepted' : 'failed'}, 1, ${r.error ?? null}, now(), now())
    ON CONFLICT (idempotency_key) DO UPDATE SET attempts = email_deliveries.attempts + 1, status = EXCLUDED.status,
      provider_id = COALESCE(EXCLUDED.provider_id, email_deliveries.provider_id), error = EXCLUDED.error, updated_at = now()`)
}

const EVENT_STATUS: Record<string, string> = {
  'email.delivered': 'delivered',
  'email.bounced': 'bounced',
  'email.complained': 'complained',
  'email.delivery_delayed': 'delayed',
  'email.failed': 'failed',
}

/** Dernier état d’un email relu chez Resend (`last_event`, ex. « delivered ») → type d’événement du webhook. */
export const eventOfLastEvent = (lastEvent?: string | null) => (lastEvent ? `email.${lastEvent}` : '')

/** Événement du webhook Resend → état du suivi. Un état final (délivré, rebond, plainte) n’est jamais rétrogradé. */
export async function applyEvent(p: P, type: string, providerId: string) {
  // Ouverture et clic (suivi activé dans Resend) : date de la première fois, sans changer l’état de délivrance.
  if (providerId && type === 'email.opened') {
    await exec(p, sql`UPDATE email_deliveries SET opened_at = COALESCE(opened_at, now()), updated_at = now() WHERE provider_id = ${providerId}`)
    return true
  }
  if (providerId && type === 'email.clicked') {
    await exec(p, sql`UPDATE email_deliveries SET clicked_at = COALESCE(clicked_at, now()), opened_at = COALESCE(opened_at, now()), updated_at = now() WHERE provider_id = ${providerId}`)
    return true
  }
  const status = EVENT_STATUS[type]
  if (!status || !providerId) return false
  await exec(p, sql`UPDATE email_deliveries SET status = ${status}, updated_at = now()
    WHERE provider_id = ${providerId} AND (status NOT IN ('delivered', 'bounced', 'complained') OR ${status} IN ('bounced', 'complained'))`)
  return true
}

/** Clé de suivi d’un email de campagne : « campagne-<id>-<empreinte du destinataire> ». */
export const campaignKey = (campaignId: number, email: string) => `campagne-${campaignId}-${recipientHash(email)}`

export type CampaignStats = { envoyes: number; delivres: number; ouverts: number; clics: number; rebonds: number; plaintes: number; echecs: number; enAttente: number }

/** Résultats d’une campagne, lus dans le suivi des emails (événements du webhook Resend). */
export async function campaignStats(p: P, campaignId: number): Promise<CampaignStats> {
  const { rows } = await exec(p, sql`SELECT
      COUNT(*)::int AS envoyes,
      COUNT(*) FILTER (WHERE status = 'delivered')::int AS delivres,
      COUNT(opened_at)::int AS ouverts,
      COUNT(clicked_at)::int AS clics,
      COUNT(*) FILTER (WHERE status = 'bounced')::int AS rebonds,
      COUNT(*) FILTER (WHERE status = 'complained')::int AS plaintes,
      COUNT(*) FILTER (WHERE status = 'failed')::int AS echecs,
      COUNT(*) FILTER (WHERE status IN ('accepted', 'delayed', 'pending'))::int AS "enAttente"
    FROM email_deliveries WHERE idempotency_key LIKE ${`campagne-${campaignId}-%`}`)
  const r = rows[0] ?? {}
  return { envoyes: Number(r.envoyes ?? 0), delivres: Number(r.delivres ?? 0), ouverts: Number(r.ouverts ?? 0), clics: Number(r.clics ?? 0), rebonds: Number(r.rebonds ?? 0), plaintes: Number(r.plaintes ?? 0), echecs: Number(r.echecs ?? 0), enAttente: Number(r.enAttente ?? 0) }
}
