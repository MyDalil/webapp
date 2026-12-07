import { generateKeyPairSync, sign } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { CONTROLE_AUDIENCE, GITHUB_ISSUER, isControleDeploiement, verifyToken } from './githubOidc'

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1' }
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url')
const now = 1_800_000_000

const token = (claims: Record<string, unknown>, kid = 'k1', alg = 'RS256') => {
  const data = `${b64({ alg, kid })}.${b64(claims)}`
  return `${data}.${sign('RSA-SHA256', Buffer.from(data), privateKey).toString('base64url')}`
}
const valid = {
  iss: GITHUB_ISSUER,
  aud: CONTROLE_AUDIENCE,
  exp: now + 300,
  repository: 'MyDalil/webapp',
  workflow_ref: 'MyDalil/webapp/.github/workflows/deploiement.yml@refs/heads/main',
  event_name: 'deployment_status',
}

describe('preuve GitHub du robot de contrôle', () => {
  it('accepte le contrôle de déploiement de DALIL', () => {
    const c = verifyToken(token(valid), [jwk], now)
    expect(c && isControleDeploiement(c)).toBe(true)
  })

  it('refuse signature, clé, algorithme, émetteur, audience ou date incorrects', () => {
    const t = token(valid)
    expect(verifyToken(`${t.slice(0, -4)}AAAA`, [jwk], now)).toBeNull()
    expect(verifyToken(token(valid, 'autre'), [jwk], now)).toBeNull()
    expect(verifyToken(token(valid, 'k1', 'none'), [jwk], now)).toBeNull()
    expect(verifyToken(token({ ...valid, iss: 'https://exemple.com' }), [jwk], now)).toBeNull()
    expect(verifyToken(token({ ...valid, aud: 'autre' }), [jwk], now)).toBeNull()
    expect(verifyToken(token({ ...valid, exp: now - 1 }), [jwk], now)).toBeNull()
    expect(verifyToken('pas.un.jeton.valide', [jwk], now)).toBeNull()
  })

  it('refuse un autre dépôt, un autre workflow ou un autre événement', () => {
    for (const autre of [
      { repository: 'pirate/webapp' },
      { workflow_ref: 'MyDalil/webapp/.github/workflows/ci.yml@refs/heads/main' },
      { event_name: 'pull_request' },
    ]) {
      const c = verifyToken(token({ ...valid, ...autre }), [jwk], now)
      expect(c && isControleDeploiement(c)).toBe(false)
    }
  })
})
