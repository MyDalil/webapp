import 'server-only'
import { createRemoteJWKSet, jwtVerify } from 'jose'

const issuer = 'https://token.actions.githubusercontent.com'
const audience = 'https://www.mydalil.com/api/mcp/github'
const repo = 'MyDalil/webapp'
const ref = 'refs/heads/main'
const workflow = `${repo}/.github/workflows/suivi-livraison.yml@${ref}`
const keys = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks`), { timeoutDuration: 5000 })

/** Clés GitHub fixes. Seul le workflow de suivi exécuté depuis main peut demander une relecture. */
export async function verifyGitHubWorkflow(header: string | null): Promise<string | null> {
  if (!header || header.length > 8192 || !/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(header)) return null
  try {
    const { payload } = await jwtVerify(header.slice(7), keys, {
      issuer, audience, algorithms: ['RS256'], requiredClaims: ['exp', 'iat', 'jti'], maxTokenAge: '5m',
    })
    if (payload.aud !== audience || payload.repository !== repo || payload.repository_id !== '1370604911' ||
        payload.workflow_ref !== workflow || payload.ref !== ref || payload.event_name !== 'workflow_run') return null
    return typeof payload.jti === 'string' && payload.jti.length > 0 && payload.jti.length <= 128 ? payload.jti : null
  } catch {
    // Les erreurs de signature, d’expiration ou de récupération de clés ne sont jamais journalisées avec le jeton.
    return null
  }
}
