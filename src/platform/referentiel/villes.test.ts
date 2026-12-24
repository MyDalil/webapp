import { describe, expect, it } from 'vitest'
import { WILAYAS } from './catalog'
import { centreOf } from './communes'
import { byCity } from './villes'

describe('villes', () => {
  it('chaque wilaya a un centre, dans l’Algérie : aucune fiche sans carte', () => {
    for (const w of WILAYAS) {
      const c = centreOf(null, w.code)
      expect(c, w.name).not.toBeNull()
      expect(c![0]).toBeGreaterThan(18)
      expect(c![0]).toBeLessThan(38)
    }
    const [lat, lng] = centreOf(null, 16)!
    expect(Math.abs(lat - 36.77) + Math.abs(lng - 3.06)).toBeLessThan(0.1)
  })
  it('liste nationale : grandes villes d’abord, adresses d’une ville ensemble, ordre gardé', () => {
    expect(byCity(['5a', '16a', '31a', '16b', '5b'], (x) => x.slice(0, -1))).toEqual(['16a', '16b', '31a', '5a', '5b'])
  })
})
