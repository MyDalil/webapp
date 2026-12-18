import { describe, expect, it } from 'vitest'
import { runEach } from './runEach'

describe('runEach', () => {
  it('isole une tâche qui lève : les suivantes tournent', async () => {
    const seen: string[] = []
    const r = await runEach(['a', 'b', 'c'], (n) => {
      seen.push(n)
      if (n === 'b') throw new Error('base injoignable')
      return Promise.resolve({ status: 'succeeded' as const })
    })
    expect(seen.filter((n) => n !== 'b')).toEqual(['a', 'c'])
    expect(r.echecs).toEqual(['b'])
    expect(r.taches.b.error).toMatch(/base injoignable/)
  })

  it('réessaie une fois et efface l’échec si la reprise réussit', async () => {
    let tries = 0
    const r = await runEach(['sauvegarde'], () => Promise.resolve(++tries === 1 ? { status: 'failed' as const, error: 'x' } : { status: 'succeeded' as const }))
    expect(tries).toBe(2)
    expect(r.ok).toBe(true)
    expect(r.reprises).toEqual(['sauvegarde'])
  })

  it('ignore une tâche inconnue', async () => {
    const r = await runEach(['?'], () => null)
    expect(r.ok).toBe(true)
    expect(r.taches).toEqual({})
  })
})
