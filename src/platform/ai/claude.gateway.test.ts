import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import { gatewayModel } from './claude'

describe('passerelle IA Vercel', () => {
  it('convertit l’identifiant du modèle', () => {
    expect(gatewayModel('claude-haiku-5-5')).toBe('anthropic/claude-haiku-5.5')
    expect(gatewayModel('anthropic/claude-sonnet-5')).toBe('anthropic/claude-sonnet-5')
  })
})
