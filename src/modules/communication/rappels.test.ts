import { describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
const { parseDue } = await import('./rappels')

describe('parseDue', () => {
  it('lit AAAA-MM-JJ et JJ/MM/AAAA (8 h UTC)', () => {
    expect(parseDue('2026-12-12')).toBe('2026-12-12T08:00:00.000Z')
    expect(parseDue('12/12/2026')).toBe('2026-12-12T08:00:00.000Z')
    expect(parseDue('5/1/2027')).toBe('2027-01-05T08:00:00.000Z')
  })
  it('refuse une date illisible', () => {
    expect(parseDue('bientôt')).toBeNull()
  })
})
