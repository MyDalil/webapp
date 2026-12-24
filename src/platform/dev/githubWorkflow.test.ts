import { readFileSync } from 'node:fs'
import { generateKeyPair, SignJWT } from 'jose'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  hit: vi.fn(async () => 0),
  monitor: vi.fn(async () => ({ demandes: 8, alertes: 3, erreurs: 0 })),
}))
vi.mock('server-only', () => ({}))
vi.mock('@/platform/security/rateLimit', () => ({ hit: mocks.hit }))
vi.mock('./monitor', () => ({ monitorJobs: mocks.monitor }))
// Garder la validation JOSE réelle, sans jamais consulter GitHub ni utiliser une identité réelle.
vi.mock('jose', async (original) => ({ ...await original<typeof import('jose')>(), createRemoteJWKSet: () => async () => publicKey }))

const { privateKey, publicKey } = await generateKeyPair('RS256')
const { POST } = await import('@/app/api/mcp/github/route')
const audience = 'https://www.mydalil.com/api/mcp/github'
const claims = {
  iss: 'https://token.actions.githubusercontent.com',
  aud: audience,
  repository: 'MyDalil/webapp',
  repository_id: '1370604911',
  workflow_ref: 'MyDalil/webapp/.github/workflows/suivi-livraison.yml@refs/heads/main',
  ref: 'refs/heads/main',
  event_name: 'workflow_run',
  jti: 'usage-unique-test',
}
const signed = (extra: Record<string, unknown> = {}, key = privateKey) => {
  const now = Math.floor(Date.now() / 1000)
  return new SignJWT({ ...claims, iat: now, exp: now + 300, ...extra }).setProtectedHeader({ alg: 'RS256' }).sign(key)
}
const call = (token?: string, body?: string, suffix = '') => POST(new Request(audience + suffix, {
  method: 'POST', headers: token ? { authorization: 'Bearer ' + token } : undefined, body,
}))

describe('retour de livraison signé par GitHub Actions', () => {
  beforeEach(() => {
    vi.stubEnv('VERCEL_ENV', 'production')
    vi.clearAllMocks()
  })
  afterEach(() => { vi.unstubAllEnvs() })

  it('refuse une signature étrangère, un appel anonyme et tout environnement hors production', async () => {
    expect((await call()).status).toBe(401)
    const other = await generateKeyPair('RS256')
    expect((await call(await signed({}, other.privateKey))).status).toBe(401)
    vi.stubEnv('VERCEL_ENV', 'preview')
    expect((await call(await signed())).status).toBe(401)
    expect(mocks.hit).not.toHaveBeenCalled()
    expect(mocks.monitor).not.toHaveBeenCalled()
  })

  it.each([
    { aud: 'https://preview.mydalil.com/api/mcp/github' }, { aud: [audience, 'autre'] },
    { iss: 'https://autre.example' }, { repository: 'autre/webapp' }, { repository_id: '1' },
    { ref: 'refs/heads/preview' }, { event_name: 'deployment_status' }, { event_name: 'pull_request' },
    { workflow_ref: 'MyDalil/webapp/.github/workflows/ci.yml@refs/heads/main' },
    { workflow_ref: 'MyDalil/webapp/.github/workflows/suivi-livraison.yml@refs/heads/preview' },
    { exp: undefined }, { exp: 1 }, { iat: 1 }, { jti: '' },
  ])('refuse une identité, un contexte ou un délai incorrect (%j)', async (extra) => {
    expect((await call(await signed(extra))).status).toBe(401)
    expect(mocks.monitor).not.toHaveBeenCalled()
  })

  it('n’accepte aucun argument, consomme le jeton une fois et ne rend aucune donnée privée', async () => {
    const token = await signed()
    expect((await call(token, '{"id":7}')).status).toBe(400)
    expect((await call(token, undefined, '?id=8')).status).toBe(400)
    expect(mocks.hit).not.toHaveBeenCalled()
    const result = await call(token)
    expect(result.status).toBe(204)
    expect(await result.text()).toBe('')
    expect(mocks.hit).toHaveBeenCalledWith('github-oidc', claims.jti, 1, 600)
    expect(mocks.monitor).toHaveBeenCalledWith()
    mocks.hit.mockResolvedValueOnce(300)
    expect((await call(token)).status).toBe(409)
    expect(mocks.monitor).toHaveBeenCalledOnce()
  })

  it('renvoie uniquement un échec en cas d’indisponibilité ou de remise incomplète', async () => {
    mocks.monitor.mockResolvedValueOnce({ demandes: 7, alertes: 5, erreurs: 1 }).mockRejectedValueOnce(new Error('interne'))
    for (const jti of ['premier', 'deuxième']) {
      const result = await call(await signed({ jti }))
      expect(result.status).toBe(503)
      expect(await result.text()).toBe('')
    }
  })

  it('n’ouvre ni planification, ni checkout, ni lecture de secrets dans les deux workflows', () => {
    const marker = readFileSync('.github/workflows/preview-vercel.yml', 'utf8')
    const callback = readFileSync('.github/workflows/suivi-livraison.yml', 'utf8')
    expect(marker).toContain('permissions: {}')
    expect(marker).toContain("github.event.deployment.environment == 'Preview'")
    expect(marker).toContain("github.event.deployment_status.state == 'failure'")
    expect(callback).toContain("github.event.workflow_run.display_title == 'Preview MyDalil terminée'")
    expect(callback).toContain('id-token: write')
    expect(callback).toContain(audience)
    expect(callback).toContain("github.ref == 'refs/heads/main'")
    expect(callback).toContain('pr.merge_commit_sha === run.head_sha')
    expect(marker + callback).not.toMatch(/(schedule|workflow_dispatch|uses):|secrets\.|checkout@/)
  })
})
