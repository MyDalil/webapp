import { describe, expect, it } from 'vitest'
import { densest, dropColor, dropSvg, iconOf } from './mapDrops'

const at = (lat: number, lng: number) => ({ pos: [lat, lng] as [number, number] })
describe('repères de la carte de l’annuaire', () => {
  it('un laboratoire est violet, un médecin rouge, une pharmacie verte', () => {
    expect(['Laboratoire', 'Médecin', 'Pharmacie'].map((metier) => dropColor(iconOf({ metier, category: '' })))).toEqual(['#6d28d9', '#b91c1c', '#15803d'])
  })
  it('position exacte : goutte pleine ; approximative : goutte blanche au bord en couleur', () => {
    expect(dropSvg('<path/>', '#6d28d9', true)).toContain('fill="#6d28d9"')
    expect(dropSvg('<path/>', '#6d28d9', false)).toContain('stroke-dasharray')
  })
  it('s’ouvre au niveau des rues dans le quartier le plus fourni, sinon sur toute la liste', () => {
    const alger = [at(36.75, 3.05), at(36.751, 3.051), at(36.752, 3.05), at(36.749, 3.052), at(36.75, 3.053)]
    expect(densest([at(24.5, 9.48), ...alger])?.zoom).toBe(14)
    expect(densest([at(24.5, 9.48), ...alger])?.center[1]).toBeCloseTo(36.75, 1)
    // La liste commence par Alger : la carte aussi, même si une petite ville est plus serrée plus loin.
    expect(densest([...Array.from({ length: 12 }, () => alger).flat(), ...Array.from({ length: 90 }, () => at(35.45, 2.9))])?.center[1]).toBeCloseTo(36.75, 1)
    expect(densest([at(24.5, 9.48), at(35.4, 6.4), { pos: null }])).toBeNull()
  })
})
