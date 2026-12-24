import { REFRESH_TTL, revocableFamily } from '@/platform/oauth/core'
import { revokeFamily } from '@/platform/oauth/connections'
import { disabled, oauthConfig, oauthJson, preflight, readParams } from '@/platform/oauth/server'
import { guard } from '@/platform/security/rateLimit'

/** Accès et renouvellement de cette seule famille sont coupés ensemble. Réponse identique pour un jeton inconnu. */
export async function POST(req: Request) {
  const cfg = oauthConfig()
  if (!cfg) return disabled()
  const limited = await guard('oauth-revoke', 60, 600)
  if (limited) return limited
  const p = await readParams(req)
  if (!p?.token) return oauthJson({ error: 'invalid_request' }, 400)
  const fam = revocableFamily(cfg, p)
  if (fam) await revokeFamily(fam, REFRESH_TTL + 60)
  return oauthJson({})
}
export const OPTIONS = preflight
