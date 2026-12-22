import { describe, expect, it } from 'vitest'
import { killSwitchUpdate, siteState } from './state'

describe('arrêt général', () => {
  it('met l’IA en pause, mais n’adoucit jamais un arrêt plus fort', () => {
    expect(killSwitchUpdate('off', 'test')).toEqual({ killSwitch: 'stop', killSwitchReason: 'test' })
    expect(killSwitchUpdate('stop', 'x')).toBeNull()
    expect(killSwitchUpdate('cut', 'x')).toBeNull()
  })
  it('état : commandes, IA, sauvegarde en retard, erreurs ; données manquantes « à vérifier »', () => {
    const now = Date.parse('2026-11-19T12:00:00Z')
    const s = siteState(
      { controls: { killSwitch: 'stop', telegramEnabled: true, maintenance: false }, aiConfigured: true, aiSpentMicros: 2_500_000, aiBudgetUsd: 10, lastBackup: '2026-11-11T12:00:00Z', errors: { total: 2, last: ['a', 'b'] } },
      now,
    )
    expect(s.arretGeneral).toBe('stop')
    expect(s.ia.depenseMoisUsd).toBe(2.5)
    expect(s.sauvegarde).toMatchObject({ ilYaHeures: 192, enRetard: true })
    expect(s.summary).toContain('pause de l’IA')
    expect(s.summary).toContain('EN RETARD')
    const u = siteState({ controls: { killSwitch: 'off' }, aiConfigured: false, aiSpentMicros: null, aiBudgetUsd: 10, lastBackup: null, errors: null }, now)
    expect(u.summary).toContain('à vérifier')
    expect(u.sauvegarde.enRetard).toBe(true)
  })
})
