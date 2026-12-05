import { describe, expect, it } from 'vitest'
import { conseils, type Chiffres } from './conseils'

const base: Chiffres = {
  fiches: 100, fichesNouvelles30j: 3, praticiens: 2, prestataires: 1, annonces: 4, membres: 10, membresNouveaux30j: 2, abonnes: 0, vues7j: 50, contacts7j: 3,
  signalements: 0, contributions: 0, annoncesAControler: 0, revendications: 0, paiements: 0, erreurs: 0, depensesAValider: 0, depensesMois: {}, iaDepenseMicros: 0,
  iaPlafondMicros: 30_000_000, derniereCampagneJours: null, campagnesAValider: 0, devPrOuvertes: 0, recherchesSansResultat: [],
}

describe('conseils du tableau de bord', () => {
  it('rien à signaler : aucun conseil', () => {
    expect(conseils(base)).toEqual([])
  })

  it('priorités : erreurs et budget IA d’abord, puis le travail en attente ; 6 au plus', () => {
    const c = conseils({ ...base, erreurs: 2, iaDepenseMicros: 25_000_000, signalements: 3, paiements: 1, revendications: 1, annoncesAControler: 2, contributions: 1, depensesAValider: 1 })
    expect(c).toHaveLength(6)
    expect(c[0].texte).toBe('2 erreurs du site non résolues.')
    expect(c[1].texte).toBe('IA : 83 % du plafond mensuel consommé.')
    expect(c.every((x) => x.prompt.length > 10)).toBe(true)
  })

  it('recherche sans résultat répétée et newsletter absente', () => {
    const c = conseils({ ...base, abonnes: 12, recherchesSansResultat: [{ q: 'orthophoniste', count: 4 }] })
    expect(c.map((x) => x.texte)).toEqual(['« orthophoniste » cherché 4 fois sans résultat (30 jours).', 'Aucune newsletter envoyée à 12 abonnés confirmés.'])
  })
})
