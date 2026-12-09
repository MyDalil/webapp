import { describe, expect, it } from 'vitest'
import { botFields, looksLikeBotName, randomToken } from './spam'

describe('looksLikeBotName', () => {
  it('repère la vague de novembre 2026', () => {
    for (const n of ['Lrxivwzz LLC', 'Dkofizpdyx LLC', 'Bhdippnt LLC']) expect(looksLikeBotName(n)).toBe(true)
  })
  it('laisse passer les vrais noms', () => {
    for (const n of ['Boulangerie El Djazair', 'Cabinet Benali', 'Sonelgaz', 'Pharmacie Centrale', 'Atlas Voyages LLC', 'Restaurant Le Tlemcen', 'Mohamed', 'Kheireddine Transport'])
      expect(looksLikeBotName(n)).toBe(false)
  })
})

describe('randomToken / botFields', () => {
  it('repère les champs aléatoires de la vague de novembre 2026', () => {
    for (const t of ['ltUVgpsBspLPoAdXaduEc', 'DeDZ8DOMV5uWTX3qsmigBZIAlCrak0', 'JqL6lbNiBhCfc4lgWM9jOPQkJ0H3hz', 'UaYqeVPmgNTfadktFBnc'])
      expect(randomToken(t)).toBe(true)
    expect(botFields({ businessName: 'Cabinet Benali', category: 'ltUVgpsBspLPoAdXaduEc' })).toBe(true)
  })
  it('laisse passer les vrais textes', () => {
    for (const t of [
      'Plombier à Alger depuis 15 ans, dépannage rapide et devis gratuit.',
      'DjezzyBusinessPro',
      'https://www.mydalil.com/annuaire/pharmacie-centrale-alger',
      'abdel.oulmi@icloud.com',
      '0558050204',
      'Élégance pour tout',
      'Anticonstitutionnellement',
    ])
      expect(randomToken(t)).toBe(false)
    expect(botFields({ businessName: 'Boulangerie El Djazair', wilaya: 'Alger', description: 'Pain traditionnel et viennoiseries chaque matin.' })).toBe(false)
  })
})
