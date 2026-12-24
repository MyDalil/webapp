import { verifyGitHubWorkflow } from '@/platform/dev/githubWorkflow'
import { monitorJobs } from '@/platform/dev/monitor'
import { hit } from '@/platform/security/rateLimit'

export const maxDuration = 180
const status = (code: number) => new Response(null, { status: code, headers: { 'cache-control': 'no-store' } })

/** Aucun identifiant, texte, lien ou statut n’est accepté du workflow. MyDalil relit ses propres demandes. */
export async function POST(req: Request) {
  if (process.env.VERCEL_ENV !== 'production') return status(401)
  const id = await verifyGitHubWorkflow(req.headers.get('authorization'))
  if (!id) return status(401)
  try {
    if (new URL(req.url).search || (await req.text()) !== '') return status(400)
    if (await hit('github-oidc', id, 1, 600)) return status(409)
    const result = await monitorJobs()
    return status(result.erreurs ? 503 : 204)
  } catch {
    return status(503)
  }
}
