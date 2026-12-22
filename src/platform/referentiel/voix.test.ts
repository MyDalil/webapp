import { describe, expect, it } from 'vitest'
import { corrigeDictee, MOTS_LIEUX, villeEntendue, villesProches } from './voix'

describe('correction parlée', () => {
  it.each([
    ['ophtalmo à Saïda non à Sétif', 'ophtalmo à Sétif'],
    ['Ophtalmo à Saïda, non, Sétif', 'Ophtalmo à Sétif'],
    ['plombier à Oran pardon à Tizi Ouzou', 'plombier à Tizi Ouzou'],
    ['dentiste à Oran non ophtalmo à Sétif', 'ophtalmo à Sétif'],
    ['dentiste à Oran je veux dire ophtalmo', 'ophtalmo à Oran'],
    ['pharmacie à Alger non à Oran non à Sétif', 'pharmacie à Sétif'],
    ['طبيب عيون في سعيدة لا في سطيف', 'طبيب عيون في سطيف'],
    ['doctor in Oran sorry in Algiers', 'doctor in Algiers'],
  ])('%s → %s', (dit, voulu) => expect(corrigeDictee(dit).texte).toBe(voulu))

  it.each(['piscine non mixte à Oran', 'restaurant non fumeur', 'passeport pour mineur', 'non', 'ophtalmo à Saïda non', 'pardon'])('laisse intact : %s', (dit) => {
    expect(corrigeDictee(dit)).toEqual({ texte: dit, retire: null })
  })
  it('dit ce qui a été retiré', () => expect(corrigeDictee('ophtalmo à Saïda non à Sétif').retire).toBe('Saïda'))
})

describe('villes', () => {
  it('trouve la ville, son nom arabe et les noms en deux mots', () => {
    expect(villeEntendue('dentiste a tizi ouzou')?.nom).toBe('Tizi Ouzou')
    expect(villeEntendue('طبيب في سطيف')?.nom).toBe('Sétif')
    expect(villeEntendue('renouveler mon passeport')).toBeNull()
  })
  it('propose d’abord les noms qui se ressemblent', () => {
    expect(villesProches('Saïda')[0]).toBe('Sétif')
    expect(villesProches('Sétif')[0]).toBe('Saïda')
    expect(villesProches('Mila')).toContain('M’Sila')
    expect(villesProches('Saïda')).not.toContain('Saïda')
  })
  it('69 wilayas données au moteur', () => expect(MOTS_LIEUX).toHaveLength(69))
})
