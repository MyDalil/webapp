import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GET, POST } from './route'
import { runAction } from '@/registry'
import { listConnections, revokeConnection } from '@/platform/oauth/connections'

vi.mock('server-only', () => ({}))
const auth = vi.fn()
vi.mock('@/platform/http', () => ({
  payload: async () => ({ auth }),
  json: (body: unknown) => Response.json(body),
  fail: (error: string, status = 400) => Response.json({ error }, { status }),
}))
vi.mock('@/platform/oauth/connections', () => ({ listConnections: vi.fn(), revokeConnection: vi.fn() }))
// Exercer le même contrôle de rôle, les mêmes schémas et les mêmes actions que le registre, sans aucun envoi.
vi.mock('@/registry', async () => {
  const { createRunner } = await import('@/platform/actions')
  const { connectionActions } = await import('@/platform/auth/connectionActions')
  return {
    newActionId: () => 'test',
    runAction: createRunner({ actions: () => connectionActions, notify: async () => {}, audit: async () => {} }),
  }
})

const origin = 'https://exemple.invalid'
const url = `${origin}/api/equipe/acces-mcp`
const cookie = 'session=fictive'
const user = { id: 8, role: 'admin', collection: 'users' }
const input = { id: 42, confirmed: true, userId: 99 }
const headers = { origin, 'content-type': 'application/json', cookie }
const request = (body: unknown = input, h: Record<string, string> = headers) =>
  new Request(url, { method: 'POST', headers: h, body: JSON.stringify(body) })

beforeEach(() => {
  vi.resetAllMocks()
  auth.mockResolvedValue({ user })
})

describe('gestion de mes autorisations depuis l’administration', () => {
  it('refuse une session absente, un jeton, un membre ou un conseiller', async () => {
    expect((await GET(new Request(url))).status).toBe(401)
    expect((await POST(request(input, { ...headers, authorization: 'Bearer test' }))).status).toBe(401)
    for (const other of [null, { ...user, collection: 'members' }, { ...user, role: 'conseiller' }]) {
      auth.mockResolvedValue({ user: other })
      expect((await GET(new Request(url, { headers }))).status).toBe(401)
      expect((await POST(request())).status).toBe(401)
    }
    expect(listConnections).not.toHaveBeenCalled()
    expect(revokeConnection).not.toHaveBeenCalled()
  })
  it('rejette une origine absente ou étrangère, un formulaire et une confirmation manquante', async () => {
    expect((await POST(request(input, { cookie }))).status).toBe(403)
    expect((await POST(request(input, { ...headers, origin: 'https://autre.invalid' }))).status).toBe(403)
    expect((await POST(request(input, { ...headers, 'content-type': 'text/plain' }))).status).toBe(415)
    for (const bad of [{ id: 42 }, { id: 42, confirmed: 'true' }, { id: -1, confirmed: true }, null]) {
      expect((await POST(request(bad))).status).toBe(400)
    }
    expect(revokeConnection).not.toHaveBeenCalled()
  })
  it('limite les deux opérations au titulaire, même si un autre identifiant est fourni', async () => {
    const row = { id: 42, client: 'Codex', rights: 'Lecture seule', lastUsedAt: '2026-12-24T11:00:00Z', expiresAt: '2027-01-23T11:00:00Z' }
    vi.mocked(listConnections).mockResolvedValue([{ ...row, client: 'Co\u200bdex', unexpected: 'omis' } as typeof row])
    const response = await GET(new Request(url + '?userId=99', { headers }))
    expect(await response.json()).toEqual([row])
    expect(listConnections).toHaveBeenCalledWith(user.id)
    vi.mocked(revokeConnection).mockResolvedValueOnce(true).mockResolvedValue(false)
    expect((await POST(request())).status).toBe(200)
    expect(revokeConnection).toHaveBeenCalledWith(user.id, input.id)
    expect((await POST(request())).status).toBe(404)
  })
  it('refuse aussi un appel direct par MCP, un agent ou une écriture sans confirmation', async () => {
    const ctx = { channel: 'admin', principal: { kind: 'staff', role: 'admin', userId: user.id, name: 'Test' }, actionId: 'test', lang: 'fr', confirmed: true } as const
    for (const change of [{ channel: 'mcp' as const }, { agent: true }, { channel: 'whatsapp' as const }]) {
      await expect(runAction('mes_connexions_mcp', {}, { ...ctx, ...change })).rejects.toMatchObject({ code: 'forbidden' })
      await expect(runAction('couper_connexion_mcp', input, { ...ctx, ...change })).rejects.toMatchObject({ code: 'forbidden' })
    }
    await expect(runAction('couper_connexion_mcp', input, { ...ctx, confirmed: false })).rejects.toMatchObject({ code: 'forbidden' })
    expect(listConnections).not.toHaveBeenCalled()
    expect(revokeConnection).not.toHaveBeenCalled()
  })
})
