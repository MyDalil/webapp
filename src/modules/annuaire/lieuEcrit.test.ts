import { describe, expect, it } from 'vitest'
import { lieuEcrit } from './lieuEcrit'

const alger = { ville: 'Alger-Centre', wilaya: '16', lat: 36.7762, lng: 3.0586 }
describe('adresse écrite contre position GPS', () => {
  it('l’adresse écrite l’emporte', () => {
    expect(lieuEcrit({ ...alger, adresse: '215 Bois des Cars 2, Dely Ibrahim' })?.ville).toBe('Dely Ibrahim')
    expect(lieuEcrit({ ...alger, adresse: 'Cité LSP Draria bâtiment 1. appartement S11' })?.ville).toBe('Draria')
  })
  it.each(['Route de Draria', '12 rue Hussein Dey', '4 Boulevard Mohamed Khemisti', 'Rue Didouche Mourad, Alger', 'Draria, Alger-Centre', ''])('rien ne change : %s', (adresse) => {
    expect(lieuEcrit({ ...alger, adresse })).toBeNull()
  })
  it('position absente ou déjà dans la commune : rien', () => {
    expect(lieuEcrit({ ...alger, lat: null, adresse: 'Draria' })).toBeNull()
    expect(lieuEcrit({ ville: 'Khraicia', wilaya: '16', lat: 36.72, lng: 2.99, adresse: 'Draria' })).toBeNull()
  })
})
