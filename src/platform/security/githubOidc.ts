import { createPublicKey, verify, type JsonWebKey } from 'node:crypto'

/**
 * Preuve d’identité GitHub Actions (OIDC), vérifiée sans bibliothèque ni secret stocké (7 déc. 2026).
 * Sert à `/api/controle` : seul le contrôle de déploiement de MyDalil/webapp reçoit le laissez-passer Vercel.
 */
export const GITHUB_ISSUER = 'https://token.actions.githubusercontent.com'
export const CONTROLE_AUDIENCE = 'mydalil-controle'
const REPOSITORY = 'mydalil/webapp'
const WORKFLOW = `${REPOSITORY}/.github/workflows/deploiement.yml@`

type Jwk = JsonWebKey & { kid?: string }
export type Claims = Record<string, unknown>

const part = (s: string) => Buffer.from(s, 'base64url')
const text = (v: unknown) => (typeof v === 'string' ? v.toLowerCase() : '')

/** Vérifie signature RS256, émetteur, audience, dates ; renvoie les champs ou null. */
export function verifyToken(token: string, keys: Jwk[], now = Date.now() / 1000): Claims | null {
  const [h, p, s, extra] = token.split('.')
  if (!h || !p || !s || extra !== undefined) return null
  try {
    const head = JSON.parse(part(h).toString('utf8')) as { alg?: string; kid?: string }
    if (head.alg !== 'RS256') return null
    const jwk = keys.find((k) => k.kid === head.kid && k.kty === 'RSA')
    if (!jwk) return null
    const ok = verify('RSA-SHA256', Buffer.from(`${h}.${p}`), createPublicKey({ key: jwk, format: 'jwk' }), part(s))
    if (!ok) return null
    const c = JSON.parse(part(p).toString('utf8')) as Claims
    const aud = Array.isArray(c.aud) ? c.aud : [c.aud]
    if (c.iss !== GITHUB_ISSUER || !aud.includes(CONTROLE_AUDIENCE)) return null
    if (typeof c.exp !== 'number' || c.exp < now) return null
    if (typeof c.nbf === 'number' && c.nbf > now + 60) return null
    return c
  } catch {
    return null
  }
}

/** Seul le workflow « Contrôle du déploiement » du dépôt DALIL, lancé par un déploiement, est admis. */
export const isControleDeploiement = (c: Claims) =>
  text(c.repository) === REPOSITORY && text(c.workflow_ref).startsWith(WORKFLOW) && c.event_name === 'deployment_status'

let cache: { keys: Jwk[]; at: number } | null = null

/** Clés publiques de GitHub, gardées 1 h. */
export async function githubKeys(): Promise<Jwk[]> {
  if (cache && Date.now() - cache.at < 3_600_000) return cache.keys
  const res = await fetch(`${GITHUB_ISSUER}/.well-known/jwks`, { cache: 'no-store' })
  if (!res.ok) throw new Error(`jwks ${res.status}`)
  const keys = ((await res.json()) as { keys?: Jwk[] }).keys ?? []
  cache = { keys, at: Date.now() }
  return keys
}
