import { describe, expect, it } from 'vitest'
import { autourVille, changeVille, corrigeDictee, MOTS_LIEUX, nomVille, villeEntendue, villesProches } from './voix'

describe('correction parlée', () => {
  it.each([
    ['ophtalmo à Saïda non à Sétif', 'ophtalmo à Sétif'],
    ['Ophtalmo à Saïda, non, Sétif', 'Ophtalmo à Sétif'],
    ['plombier à Oran pardon à Tizi Ouzou', 'plombier à Tizi Ouzou'],
    ['dentiste à Oran non ophtalmo à Sétif', 'ophtalmo à Sétif'],
    ['dentiste à Oran je veux dire ophtalmo', 'ophtalmo à Oran'],
    ['pharmacie à Alger non à Oran non à Sétif', 'pharmacie à Sétif'],
    ['طبيب عيون في سعيدة لا في سطيف', 'طبيب عيون في سطيف'],
    ['ophtalmo à Saïda machi Saïda à Sétif', 'ophtalmo à Sétif'],
    ['ophtalmo à Saïda non pas Saïda Sétif', 'ophtalmo à Sétif'],
    ['ophtalmo à Sétif machi Saïda', 'ophtalmo à Sétif'],
    ['tbib f saida lala f stif', 'tbib f stif'],
    ['طبيب فسعيدة لالا فسطيف', 'طبيب فسطيف'],
    ['طبيب في سعيدة لا لا في سطيف', 'طبيب في سطيف'],
    ['صيدلية في سعيدة ماشي سعيدة في سطيف', 'صيدلية في سطيف'],
    ['doctor in Oran sorry in Algiers', 'doctor in Algiers'],
  ])('%s → %s', (dit, voulu) => expect(corrigeDictee(dit).texte).toBe(voulu))

  it.each(['piscine non mixte à Oran', 'restaurant non fumeur', 'passeport pour mineur', 'non', 'ophtalmo à Saïda non', 'pardon', 'restaurant pas cher à Oran', 'ماشي ساهلة'])('laisse intact : %s', (dit) => {
    expect(corrigeDictee(dit)).toEqual({ texte: dit, retire: null, avant: null })
  })
  it('dit ce qui a été retiré', () => expect(corrigeDictee('ophtalmo à Saïda non à Sétif').retire).toBe('Saïda'))
  it('sait revenir à la phrase d’avant la dernière correction', () => {
    expect(corrigeDictee('ophtalmo à Saïda non à Sétif').avant).toBe('ophtalmo à Saïda')
    expect(corrigeDictee('pharmacie à Alger non à Oran non à Sétif')).toEqual({ texte: 'pharmacie à Sétif', retire: 'Oran', avant: 'pharmacie à Oran' })
  })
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
  it('coupe la phrase autour de la ville et la remplace', () => {
    expect(autourVille('ophtalmo à Saïda demain')).toEqual({ avant: 'ophtalmo à', ville: 'Saïda', nom: 'Saïda', apres: 'demain' })
    expect(changeVille('ophtalmo à Saïda demain', 'Sétif', 'fr')).toBe('ophtalmo à Sétif demain')
    expect(changeVille('طبيب فسعيدة', 'Sétif', 'ar')).toBe('طبيب فسطيف')
    expect(changeVille('طبيب في بجاية', 'Sétif', 'ar')).toBe('طبيب في سطيف')
    expect(nomVille('Alger', 'en')).toBe('Algiers')
    expect(nomVille('Sétif', 'ar')).toBe('سطيف')
  })
  it('69 wilayas données au moteur', () => expect(MOTS_LIEUX).toHaveLength(69))
})
