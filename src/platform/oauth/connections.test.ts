import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeConfig, s256, type ConnectionGrant } from './core'

type Query = { text: string; args: unknown[] }
const db = vi.hoisted(() => ({
  execute: vi.fn<(q: Query) => Promise<{ rows: Record<string, unknown>[] }>>(),
  mirror: vi.fn(async () => 1),
  hit: vi.fn(async () => 0),
  account: vi.fn(async (id: number) => ({ id, name: 'Compte de test', role: 'admin', hash: 'test' })),
}))
vi.mock('server-only', () => ({}))
vi.mock('@payloadcms/db-postgres', () => ({ sql: (parts: TemplateStringsArray, ...args: unknown[]) => ({ text: parts.join('?'), args }) }))
vi.mock('@/platform/http', () => ({ payload: async () => ({ db: { drizzle: { execute: db.execute } } }) }))
vi.mock('@/platform/telegram/notify', () => ({ mirrorToOwner: db.mirror }))
vi.mock('@/platform/security/rateLimit', () => ({ hit: db.hit }))
vi.mock('./server', () => ({
  oauthConfig: () => makeConfig('identifiant-de-test-unique-oauth', '1', 'https://dalil.example'),
  requireUserRecord: db.account,
}))

const { alertOwner, checkConnection, listConnections, revokeConnection, revokeFamily, saveConnection } = await import('./connections')
const grant: ConnectionGrant = { userId: 7, scope: 'mcp:read', fam: 'famille-test', stamp: 'compte-test', issued: 1_800_000_000 }

describe('registre des connexions OAuth', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    db.execute.mockResolvedValue({ rows: [] })
  })

  it('ne transmet que des empreintes en base et refuse une rotation sans ligne active', async () => {
    db.execute.mockResolvedValueOnce({ rows: [{ id: 82 }] })
    expect(await saveConnection(grant, 'Application', true)).toBe(true)
    const [{ args }] = db.execute.mock.calls[0]
    expect(args).toContain(s256(grant.fam))
    expect(args).toContain(s256(grant.stamp))
    expect(args).not.toContain(grant.fam)
    expect(args).not.toContain(grant.stamp)
    expect(await saveConnection(grant, 'Application', false)).toBe(false)
    expect(await checkConnection(grant)).toBe(false)
    expect(db.execute).toHaveBeenCalledTimes(3)
  })

  it('liste uniquement les champs destinés à l’utilisateur et lie la coupure au compte et à la connexion', async () => {
    const date = '2026-12-24T11:03:04.000Z'
    db.execute.mockResolvedValueOnce({ rows: [{ id: 82, client: 'Application', scope: 'mcp:dev', last_used_at: date, expires_at: date, family_hash: 'interne' }] })
    expect(await listConnections(7)).toEqual([{ id: 82, client: 'Application', rights: 'Développement', lastUsedAt: date, expiresAt: date }])
    expect(await revokeConnection(8, 82)).toBe(false)
    const [{ text, args }] = db.execute.mock.calls[1]
    expect(text).toContain('WHERE user_id = ? AND id = ? AND revoked_at IS NULL')
    expect(args).toEqual([8, 82])
    db.execute.mockResolvedValueOnce({ rows: [{ id: 82 }] })
    expect(await revokeConnection(7, 82)).toBe(true)
    expect(await revokeConnection(7, 82)).toBe(false)
  })

  it('distingue un compte invérifiable d’une liste de connexions réellement vide', async () => {
    db.account.mockRejectedValueOnce(new Error('Compte indisponible'))
    await expect(listConnections(7)).rejects.toThrow('Compte indisponible')
    expect(db.execute).not.toHaveBeenCalled()
    await expect(listConnections(7)).resolves.toEqual([])
  })

  it('signale une seule fois au titulaire une déconnexion confirmée, sans donnée technique', async () => {
    await revokeFamily(grant.fam, 3600)
    expect(db.hit).toHaveBeenCalledWith('oauth-fam', grant.fam, 0, 3600)
    db.execute.mockResolvedValueOnce({ rows: [{ id: 82, user_id: 7, revoked_at: new Date() }] })
    await alertOwner(grant.fam)
    await alertOwner(grant.fam)
    expect(db.execute.mock.calls[1][0].text).toContain('alerted_at IS NULL')
    expect(db.mirror).toHaveBeenCalledOnce()
    expect(db.mirror).toHaveBeenCalledWith(expect.anything(), 7, [{ text: expect.stringContaining('82 est révoquée') }])
    expect(JSON.stringify(db.mirror.mock.calls)).not.toContain(grant.fam)
  })

  it.each(['indisponible', 'exception'])('libère la réservation en cas de remise Telegram impossible (%s)', async (mode) => {
    const claim = { rows: [{ id: 82, user_id: 7, revoked_at: null }] }
    db.execute.mockResolvedValueOnce(claim).mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce(claim)
    if (mode === 'exception') db.mirror.mockRejectedValueOnce(new Error('Transport indisponible'))
    else db.mirror.mockResolvedValueOnce(0)
    await alertOwner(grant.fam)
    const release = db.execute.mock.calls[1]?.[0]
    expect(release?.text).toContain('SET alerted_at = NULL')
    expect(release?.args).toEqual([82, s256(grant.fam)])
    await alertOwner(grant.fam)
    expect(db.mirror).toHaveBeenCalledTimes(2)
    expect(db.execute).toHaveBeenCalledTimes(3)
    expect(JSON.stringify(db.mirror.mock.calls)).not.toContain(grant.fam)
  })
})
