import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
import { localIntent } from './intent'

describe('localIntent (19 déc. 2026, audit Muse)', () => {
  it('« pharmacie de garde » ouvre les pharmacies, pas la garde d’enfants', () => {
    const i = localIntent('pharmacie de garde Alger')
    expect(i.target).toBe('annuaire')
    expect(i.url.toLowerCase()).toContain('pharmacies')
  })
  it('« garde d’enfants » reste un service', () => {
    expect(localIntent('garde d’enfants à Oran').target).toBe('services')
  })
})
