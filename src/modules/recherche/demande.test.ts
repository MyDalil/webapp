import { describe, expect, it } from 'vitest'
import { comprendre } from './demande'
import { LABELS } from './metiers'

const vu = (q: string) => {
  const d = comprendre(q)
  return [d.metier?.label ?? null, d.lieu, d.nom]
}
describe('comprendre une vraie phrase', () => {
  it.each([
    ['Je recherche un dentiste à Alger vers le centre', 'Dentistes', 'Alger', ''],
    ['Je cherche vous avez vu un électricien je', 'Électriciens', null, ''],
    ['bonjour, je voudrais trouver un bon ophtalmo pas cher à Sétif svp', 'Ophtalmologues', 'Sétif', ''],
    ['où manger à Oran', 'Restaurants', 'Oran', ''],
    ['wine kayen tbib snan f wahran', 'Dentistes', 'Oran', ''],
    ['وين كاين طبيب الأسنان؟ في سطيف.', 'Dentistes', 'Sétif', ''],
    ['mosquée Draria', 'Mosquées', 'Draria', ''],
    ['cabinet dentaire Dr Ghazli Baraki', 'Dentistes', 'Baraki', 'dr ghazli'],
    ['électricien auto à Alger', 'Électriciens auto', 'Alger', ''],
    ['école pour les enfants', 'Écoles', null, ''],
    ['pharmacie', 'Pharmacies', null, ''],
    ['I am looking for a dentist in Algiers', 'Dentistes', 'Alger', ''],
    ['dentise à Oran', 'Dentistes', 'Oran', ''],
  ])('%s', (q, metier, lieu, nom) => expect(vu(q)).toEqual([metier, lieu, nom]))

  it('part du centre de la ville nommée', () => {
    expect(comprendre('dentiste à Alger').depuis?.lat).toBeCloseTo(36.776, 2)
    expect(comprendre('dentiste à Sétif').depuis?.lat).toBeCloseTo(36.19, 1)
    expect(comprendre('dentiste').depuis).toBeNull()
  })
  it('sans métier : la phrase utile seulement, rien d’inventé', () => {
    expect(comprendre('Je veux renouveler mon passeport')).toMatchObject({ metier: null, texte: 'renouveler passeport' })
    expect(comprendre('centre commercial Bab Ezzouar').texte).toBe('centre commercial bab ezzouar')
    expect(comprendre('je').texte).toBe('je')
  })
})

describe('« Changer de ville » relance la même recherche', () => {
  it.each(LABELS)('%s à Oran', (label) => {
    const d = comprendre(`${label} à Oran`)
    expect([[d.metier?.label, d.metier?.un].includes(label), d.lieu, d.nom]).toEqual([true, 'Oran', ''])
  })
})
