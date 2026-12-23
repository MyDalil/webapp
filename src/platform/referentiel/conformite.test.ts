import { describe, expect, it } from 'vitest'
import { adDeclaration, adForbidden, ageOn, isMinor, prohibitedItem, retentionLimit } from './conformite'

describe('conformité', () => {
  it('santé et droit : jamais de visibilité payante ; les autres catégories : possible', () => {
    expect(adForbidden('practitioners')).toBe(true)
    for (const c of ['Médecins', 'Dentistes', 'Pharmacies', 'Cliniques', 'Avocats', 'Notaires']) expect(adForbidden('places', c), c).toBe(true)
    for (const c of ['Restaurants', 'Hôtels', 'Agences de voyages', 'Artisans', undefined]) expect(adForbidden('places', c), String(c)).toBe(false)
    expect(adForbidden('providers', 'Médecins')).toBe(false)
  })
  it('objets interdits à la vente en ligne', () => {
    for (const [t, why] of [['Cartouche de cigarettes', 'tabac'], ['Bouteille de vin rouge', 'alcool'], ['Médicaments de France', 'médicaments'], ['Fusil de chasse', 'armes et munitions'], ['Drone DJI', 'matériel sensible soumis à autorisation'], ['Chardonneret mâle', 'espèces protégées ou objets archéologiques'], ['Vends permis de conduire', 'papiers officiels']] as const) expect(prohibitedItem(t), t).toBe(why)
  })
  it('un objet courant n’est pas bloqué', () => {
    for (const t of ['Armoire à pharmacie', 'Pistolet à colle', 'Verres à vin', 'Cartouche d’encre HP', 'Canapé rouge', 'Appartement près de la résidence universitaire', 'Fusil à harpon jouet', 'Livre sur le tabac et la santé', 'Voiture avec permis B demandé', 'Table de jeu pour enfant', 'Vends résidentiel F3']) expect(prohibitedItem(t), t).toBeNull()
  })
  it('âge et minorité', () => {
    const now = new Date('2026-12-23T10:00:00Z')
    expect(ageOn('2010-12-24', now)).toBe(15)
    expect(ageOn('2010-12-23', now)).toBe(16)
    expect(ageOn('', now)).toBeNull()
    expect(isMinor('2010-01-01', now)).toBe(true)
    expect(isMinor('1960-01-01', now)).toBe(false)
    expect(isMinor('', now)).toBe(false)
  })
  it('conservation : 12 mois avant aujourd’hui', () => {
    expect(retentionLimit(12, new Date('2026-12-23T00:00:00Z')).toISOString().slice(0, 10)).toBe('2025-12-23')
  })
  it('déclaration demandée selon l’annonce', () => {
    expect(adDeclaration({ category: 'emploi', sub: 'offre', pro: false })).toBe('emploi')
    expect(adDeclaration({ category: 'emploi', sub: 'demande', pro: false })).toBeNull()
    expect(adDeclaration({ category: 'immobilier', deal: 'vente', pro: true })).toBe('agrement')
    expect(adDeclaration({ category: 'immobilier', deal: 'location-vacances', pro: false })).toBe('vacances')
    expect(adDeclaration({ category: 'immobilier', deal: 'vente', pro: false })).toBeNull()
    expect(adDeclaration({ category: 'objets', pro: true })).toBeNull()
  })
})
