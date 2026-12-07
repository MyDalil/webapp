import { fail, json } from '@/platform/http'
import { githubKeys, isControleDeploiement, verifyToken } from '@/platform/security/githubOidc'

/**
 * Laissez-passer du robot de contrôle (7 déc. 2026) : le workflow « Contrôle du déploiement » présente
 * sa preuve d’identité GitHub (OIDC, audience `mydalil-controle`) et reçoit le laissez-passer Vercel
 * (`VERCEL_AUTOMATION_BYPASS_SECRET`, exposé par Vercel au déploiement). Aucun secret stocké dans GitHub.
 */
export async function POST(req: Request) {
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim()
  if (!token) return fail('Preuve manquante.', 401)
  const claims = verifyToken(token, await githubKeys().catch(() => []))
  if (!claims || !isControleDeploiement(claims)) return fail('Preuve refusée.', 403)
  const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET?.trim()
  if (!bypass) return fail('Laissez-passer indisponible.', 503)
  return json({ bypass })
}
