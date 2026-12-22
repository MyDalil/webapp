import { describe, expect, it } from 'vitest'
import { cleanAddress } from './cleanAddress'

describe('cleanAddress', () => {
  it('vide une adresse sans information', () => {
    expect(cleanAddress('anywhere', 'Bab Ezzouar')).toBeNull()
    expect(cleanAddress('Algérie')).toBeNull()
    expect(cleanAddress('Oran', 'Oran', 'Oran')).toBeNull()
    expect(cleanAddress(' - ')).toBeNull()
  })
  it('garde une vraie indication', () => {
    expect(cleanAddress('RN 5', 'Lakhdaria')).toBe('RN 5')
    expect(cleanAddress('2 rue des frères Ferroum', 'Kouba')).toBe('2 rue des frères Ferroum')
    expect(cleanAddress('Cité AADL 1200 logements', 'Oran')).toBe('Cité AADL 1200 logements')
  })
})
