import 'server-only'
import { sql } from '@payloadcms/db-postgres'
import { payload } from '@/platform/http'
import { hit } from '@/platform/security/rateLimit'
import { REFRESH_TTL, s256, staffPrincipal, userStamp, type ConnectionGrant } from './core'
import { isScope, profiles, SCOPE } from './scopes'
import { oauthConfig, requireUserRecord } from './server'

export type OAuthConnection = { id: number; client: string; rights: string; lastUsedAt: string; expiresAt: string }

type Db = { drizzle: { execute: (q: unknown) => Promise<{ rows: Record<string, unknown>[] }> } }
async function query(q: unknown) {
  const p = await payload()
  return (await (p.db as unknown as Db).drizzle.execute(q)).rows
}

/** Une rotation n’insère jamais une connexion disparue et ne réactive jamais une connexion coupée. */
export async function saveConnection(grant: ConnectionGrant, client: string, initial: boolean): Promise<boolean> {
  const { userId, scope, stamp, fam, issued } = grant
  const hash = s256(fam)
  const session = s256(stamp)
  const expiry = new Date((issued + REFRESH_TTL) * 1000).toISOString()
  const rows = initial || scope === SCOPE
    ? await query(sql`
        INSERT INTO oauth_connections (user_id, family_hash, stamp_hash, client, scope, expires_at)
        VALUES (${userId}, ${hash}, ${session}, ${client}, ${scope}, ${expiry})
        ON CONFLICT (family_hash) DO UPDATE SET
          last_used_at = now(), client = excluded.client, expires_at = GREATEST(oauth_connections.expires_at, excluded.expires_at)
        WHERE oauth_connections.revoked_at IS NULL AND oauth_connections.user_id = excluded.user_id
          AND oauth_connections.stamp_hash = excluded.stamp_hash AND oauth_connections.scope = excluded.scope
        RETURNING id`)
    : await query(sql`
        UPDATE oauth_connections SET last_used_at = now(), expires_at = ${expiry}
        WHERE family_hash = ${hash} AND user_id = ${userId} AND stamp_hash = ${session} AND scope = ${scope}
          AND revoked_at IS NULL AND expires_at > now()
        RETURNING id`)
  return rows.length === 1
}

/** Un appel MCP ne prolonge jamais le renouvellement. Dernier usage actualisé au plus une fois par minute. */
export async function checkConnection(grant: ConnectionGrant): Promise<boolean> {
  const { fam, userId, stamp, scope } = grant
  const rows = await query(sql`
    WITH active AS (
      SELECT id FROM oauth_connections
      WHERE family_hash = ${s256(fam)} AND user_id = ${userId} AND stamp_hash = ${s256(stamp)}
        AND scope = ${scope} AND revoked_at IS NULL AND expires_at > now()
    ), touched AS (
      UPDATE oauth_connections SET last_used_at = now()
      WHERE id IN (SELECT id FROM active) AND revoked_at IS NULL AND last_used_at < now() - interval '1 minute'
    )
    SELECT id FROM active`)
  if (rows.length === 1) return true
  // Avant le registre, seuls les jetons signés « mcp » existaient. Leur ancienneté est conservée.
  return scope === SCOPE && saveConnection(grant, 'Application antérieure', false)
}

export async function listConnections(userId: number): Promise<OAuthConnection[]> {
  const cfg = oauthConfig()
  if (!cfg) throw new Error('Les connexions sont momentanément indisponibles.')
  const user = await requireUserRecord(userId)
  const principal = staffPrincipal(user)
  if (!principal || principal.userId !== userId) throw new Error('Impossible de vérifier les accès du compte.')
  const rows = await query(sql`
    SELECT id, client, scope, last_used_at, expires_at FROM oauth_connections
    WHERE user_id = ${userId} AND stamp_hash = ${s256(userStamp(cfg, user))} AND revoked_at IS NULL AND expires_at > now()
    ORDER BY last_used_at DESC, id DESC`)
  return rows.filter((r) => isScope(r.scope)).map((r) => ({
    id: Number(r.id),
    client: String(r.client),
    rights: r.scope === SCOPE ? 'Ancien accès selon le rôle' :
      principal.role === 'editor' && r.scope === 'mcp:dev' ? 'Développement suspendu' :
      principal.role === 'editor' && r.scope !== 'mcp:read' ? 'Brouillons' : profiles.find((p) => p.scope === r.scope)!.label,
    lastUsedAt: new Date(String(r.last_used_at)).toISOString(),
    expiresAt: new Date(String(r.expires_at)).toISOString(),
  }))
}

/** Révocation demandée par le titulaire authentifié dans l’admin ou Telegram. */
export async function revokeConnection(userId: number, id: number): Promise<boolean> {
  if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) return false
  const rows = await query(sql`
    UPDATE oauth_connections SET revoked_at = now()
    WHERE user_id = ${userId} AND id = ${id} AND revoked_at IS NULL AND expires_at > now()
    RETURNING id`)
  return rows.length === 1
}

/** Rejeu ou déconnexion OAuth. Le compteur couvre aussi les jetons antérieurs au registre. */
export async function revokeFamily(fam: string, ttlSec: number) {
  await hit('oauth-fam', fam, 0, ttlSec)
  await query(sql`UPDATE oauth_connections SET revoked_at = now() WHERE family_hash = ${s256(fam)} AND revoked_at IS NULL`)
}

/** Une seule alerte au titulaire d’une famille signée, effectivement révoquée ou expirée en base. */
export async function alertOwner(fam: string) {
  try {
    const rows = await query(sql`
      UPDATE oauth_connections SET alerted_at = now()
      WHERE family_hash = ${s256(fam)} AND alerted_at IS NULL AND (revoked_at IS NOT NULL OR expires_at <= now())
      RETURNING id, user_id, revoked_at`)
    const r = rows[0]
    if (!r) return
    let delivered = 0
    try {
      const { mirrorToOwner } = await import('@/platform/telegram/notify')
      const cause = r.revoked_at ? 'révoquée' : 'expirée'
      delivered = await mirrorToOwner(await payload(), Number(r.user_id), [{
        text: `La connexion IA n° ${r.id} est ${cause}. Si vous souhaitez continuer, reliez l’application à MyDalil. Si vous avez coupé cet accès, aucune action n’est nécessaire.`,
      }])
    } finally {
      // La réservation bloque les appels concurrents. Seule une remise confirmée la rend définitive.
      if (!delivered) await query(sql`
        UPDATE oauth_connections SET alerted_at = NULL
        WHERE id = ${Number(r.id)} AND family_hash = ${s256(fam)}`)
    }
  } catch {
    // Une indisponibilité de Telegram ne doit jamais modifier la décision d’autorisation.
  }
}
