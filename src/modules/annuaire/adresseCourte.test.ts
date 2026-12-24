import { describe, expect, it } from 'vitest'
import { adresseCourte } from './adresseCourte'

describe('adresse dans une liste', () => {
  it.each([
    ['Cabinet vétérinaire samovet Baraki', 'Cabinet vétérinaire samovet', 'Baraki'],
    ['QF22+MG Bir El Djir', 'Cabinet vétérinaire EL MENZAH', 'Bir El Djir'],
    ['12 rue Didouche Mourad', 'Pharmacie Didouche', '12 rue Didouche Mourad'],
    ['Cité 40 Logts, 0555 12 34 56', 'Dr Amrani', 'Cité 40 Logts,'],
    ['Clinique El Azhar', 'Clinique El Azhar', ''],
    ['حي مومني رابح قسنطينة', 'Cabinet Vétérinaire Marmi', 'حي مومني رابح قسنطينة'],
    ['', 'Musée', ''],
  ])('%s', (adresse, nom, attendu) => expect(adresseCourte(adresse, nom)).toBe(attendu))
})
