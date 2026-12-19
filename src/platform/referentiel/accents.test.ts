import { describe, expect, it } from 'vitest'
import { accentFr, splitPlaceName } from './accents'

describe('accentFr', () => {
  it('rétablit les accents des noms importés', () => {
    expect(accentFr('Ecole pour Enfants Handicapés Visuels')).toBe('École pour Enfants Handicapés Visuels')
    expect(accentFr('ECOLE PRIMAIRE EL AMIR')).toBe('École Primaire El Amir')
    expect(accentFr('CHU DE TIZI OUZOU')).toBe('CHU de Tizi Ouzou')
    expect(accentFr('Etablissement hospitalier specialise')).toBe('Établissement hospitalier spécialisé')
    expect(accentFr('Mosquee El Feth')).toBe('Mosquée El Feth')
  })
  it('laisse un nom juste ou inconnu identique', () => {
    expect(accentFr('École Ibn Khaldoun')).toBe('École Ibn Khaldoun')
    expect(accentFr('Hotel Sofitel')).toBe('Hotel Sofitel')
    expect(accentFr('مدرسة')).toBe('مدرسة')
  })
})

describe('splitPlaceName', () => {
  it('sépare un nom en plusieurs langues', () => {
    expect(splitPlaceName('Stade du 5 juillet | 5 July Stadium | ملعب 5 جويلية')).toEqual({ name: 'Stade du 5 juillet', nameEn: '5 July Stadium', nameAr: 'ملعب 5 جويلية' })
  })
  it('laisse un nom simple', () => {
    expect(splitPlaceName('Ecole Ibn Badis')).toEqual({ name: 'École Ibn Badis' })
  })
})

describe('tidyCase : sigles gardés (constat du 19 nov. 2026)', async () => {
  const { tidyCase } = await import('./accents')
  it('garde les sigles inconnus et pointés', () => {
    expect(tidyCase('ECOLE NATIONALE SUPERIEURE VETERINAIRE ENSV')).toMatch(/ENSV$/)
    expect(tidyCase('CENTRE CNFPH ALGER')).toBe('Centre CNFPH Alger')
    expect(tidyCase('C.F.P.A EL HARRACH')).toBe('C.F.P.A El Harrach')
    expect(tidyCase('INPED BOUMERDES')).toBe('INPED Boumerdes')
  })
  it('met en casse normale les mots courants', () => {
    expect(tidyCase('ECOLE PRIMAIRE EL AMIR')).toBe('Ecole Primaire El Amir')
    expect(tidyCase('STADE DU 5 JUILLET')).toBe('Stade du 5 Juillet')
  })
})

describe('tidyName (19 déc. 2026, audit Muse)', async () => {
  const { tidyName } = await import('./accents')
  it('met la première lettre et le nom après « Dr » en majuscule', () => {
    expect(tidyName('dentiste Dr Kobbi née Ider')).toBe('Dentiste Dr Kobbi née Ider')
    expect(tidyName('Cabinet de Dentisterie Esthétique Dr barkat')).toBe('Cabinet de Dentisterie Esthétique Dr Barkat')
    expect(tidyName('  "Pharmacie  El Amel" -')).toBe('Pharmacie El Amel')
  })
  it('laisse un nom propre ou arabe identique', () => {
    expect(tidyName('Dr KHADIR. T Dentiste')).toBe('Dr KHADIR. T Dentiste')
    expect(tidyName('Chafai Benmehania Dentistry')).toBe('Chafai Benmehania Dentistry')
    expect(tidyName('صيدلية الأمل')).toBe('صيدلية الأمل')
    expect(tidyName('el Mouradia')).toBe('El Mouradia')
  })
})

describe('tidyName : nom tout en minuscules', async () => {
  const { tidyName } = await import('./accents')
  it('majuscule à chaque mot, sigles et petits mots respectés', () => {
    expect(tidyName('pharmacie cherifi')).toBe('Pharmacie Cherifi')
    expect(tidyName('eph sougueur guermit')).toBe('EPH Sougueur Guermit')
    expect(tidyName('clinique de oued edhous')).toBe('Clinique de Oued Edhous')
    expect(tidyName('vêtement d’hommes')).toBe('Vêtement d’hommes')
    expect(tidyName('lycée 1 novembre')).toBe('Lycée 1 Novembre')
  })
})
