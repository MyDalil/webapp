import { allowed } from '@/platform/actions/context'
import { CRITICAL_ACTIONS } from '@/platform/actions/types'
import { isOwnerRole } from '@/platform/access'
import { resolvePrincipal } from '@/platform/auth/apiKeys'
import { oauthConfig, wwwAuthenticate } from '@/platform/oauth/server'
import { actionsFor, newActionId, runAction } from '@/registry'
import { answer, langOfUrl, methodNotAllowed, preflight, reply } from '../http'
import { LIMITS, accountLimit, countCall, ipLimit } from '../limits'

/** Serveur MCP de l’équipe : clé API nominative ou jeton OAuth ; outils selon le rôle du compte. */
export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  // Limite large par IP avant authentification (essais de jetons), puis limite par compte.
  const limited = await ipLimit('mcp-admin', LIMITS.adminPerIp)
  if (limited) return limited
  const principal = await resolvePrincipal(req)
  if (principal.kind !== 'staff' || !allowed('staff', principal))
    return reply(401, { error: 'Authentification requise : clé API DALIL ou connexion OAuth d’un compte de l’équipe.' }, { 'www-authenticate': wwwAuthenticate(oauthConfig()) })
  const perAccount = await accountLimit(principal.userId)
  if (perAccount) return perAccount
  const lang = langOfUrl(req.url)
  const owner = isOwnerRole(principal.role)
  return answer(req, {
    // God mode (8 déc. 2026, décision de Rad) : un propriétaire (patron, admin) voit et exécute tout ; son ordre vaut
    // validation. Un rédacteur garde les brouillons, sans action d’administration qui écrit.
    list: () => (owner ? actionsFor(principal) : actionsFor(principal).filter((a) => a.readOnly || a.access !== 'admin')),
    call: async (name, args) => {
      await countCall('mcp-admin-compte', `user:${principal.userId}`, LIMITS.adminPerAccount)
      // Rayon d’action borné même pour un propriétaire : 30 actions critiques par heure au plus (ordre caché, jeton volé).
      if (CRITICAL_ACTIONS.includes(name)) await countCall('mcp-critique', `user:${principal.userId}`, LIMITS.criticalPerHour, 3600)
      return runAction(name, args, { principal, channel: 'mcp', actionId: newActionId(), lang, confirmed: owner })
    },
  })
}

export const GET = methodNotAllowed
export const OPTIONS = preflight
