import { isStaffUser } from '@/platform/access'
import { ActionError, principalFromUser } from '@/platform/actions'
import { fail, json, payload } from '@/platform/http'
import { newActionId, runAction } from '@/registry'

/** Uniquement la session navigateur de l’équipe, jamais un jeton de l’application à déconnecter. */
async function session(req: Request) {
  if (req.headers.has('authorization') || !req.headers.has('cookie')) return null
  const p = await payload()
  const { user } = await p.auth({ headers: req.headers })
  if (!isStaffUser(user)) return null
  return { principal: principalFromUser(user), channel: 'admin' as const, actionId: newActionId(), lang: 'fr' as const }
}

export async function GET(req: Request) {
  const ctx = await session(req)
  if (!ctx) return fail('Reconnectez-vous à l’administration.', 401)
  try {
    return json(await runAction('mes_connexions_mcp', {}, ctx))
  } catch {
    return fail('Liste indisponible. Réessayez dans quelques instants.', 503)
  }
}

export async function POST(req: Request) {
  if (req.headers.get('origin') !== new URL(req.url).origin) return fail('Origine refusée.', 403)
  if (req.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return fail('Format attendu JSON.', 415)
  const ctx = await session(req)
  if (!ctx) return fail('Reconnectez-vous à l’administration.', 401)
  const body = await req.json().catch(() => null)
  if (body?.confirmed !== true || !Number.isSafeInteger(body.id) || body.id < 1) return fail('Confirmez la connexion à couper.')
  try {
    return json(await runAction('couper_connexion_mcp', { id: body.id }, { ...ctx, confirmed: true }))
  } catch (e) {
    if (e instanceof ActionError && e.code === 'not_found') return fail(e.message, 404)
    return fail('Déconnexion non vérifiée. Actualisez vos accès.', 503)
  }
}
