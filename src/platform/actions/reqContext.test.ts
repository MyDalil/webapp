import { describe, expect, it, vi } from 'vitest'
import type { PayloadRequest } from 'payload'
import { audit } from '@/platform/audit/audit'
import { closeReqContext, openReqContext, reqContextOf } from './reqContext'

const ctx = (actionId: string) => ({ principal: { kind: 'staff', userId: 1, role: 'admin', name: 'T' }, channel: 'mcp', actionId, lang: 'fr' }) as never
const p = { create: vi.fn(async () => ({})) } as never

describe('closeReqContext : identifiant consommé, quelle que soit la requête', () => {
  it('rien d’écrit : non consommé (l’exécuteur écrit la ligne avec l’identifiant de l’action)', () => {
    openReqContext(ctx('r1'), 'x')
    expect(closeReqContext('r1')).toEqual({ consumed: false })
  })
  it('écrit par le contexte d’action (payloadFor)', async () => {
    openReqContext(ctx('r2'), 'x')
    await audit(p, { context: reqContextOf(ctx('r2')) } as unknown as PayloadRequest, { action: 'modification', summary: 'x' })
    expect(closeReqContext('r2')).toEqual({ consumed: true })
  })
  it('écrit par une requête séparée (staffReq des opérations, Commandes) : consommé aussi', async () => {
    openReqContext(ctx('r3'), 'x')
    await audit(p, { context: { channel: 'agent', actionId: 'r3' } } as unknown as PayloadRequest, { action: 'modification', summary: 'x' })
    expect(closeReqContext('r3')).toEqual({ consumed: true })
  })
})
