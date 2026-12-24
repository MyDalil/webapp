import { describe, expect, it } from 'vitest'
import { distanceLabel, kmBetween, positionOf, positionParam } from './position'

describe('position (« Autour de moi »)', () => {
  it('accepte l’Algérie, refuse le reste et les valeurs fausses', () => {
    expect(positionOf('36.753,3.058')).toEqual({ lat: 36.753, lng: 3.058 })
    for (const v of ['48.856,2.352', '36.7', 'a,b', '', null, '36.753,3.058;drop']) expect(positionOf(v)).toBeNull()
  })
  it('arrondit la position et écrit la distance', () => {
    expect(positionParam(36.75312, 3.05876)).toBe('36.753,3.059')
    expect(distanceLabel(kmBetween({ lat: 36.75, lng: 3.05 }, { lat: 36.7527, lng: 3.05 }))).toBe('300 m')
    expect(distanceLabel(2.44)).toBe('2,4 km')
  })
})
