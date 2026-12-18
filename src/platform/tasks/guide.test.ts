import { describe, expect, it } from 'vitest'
import { failureGuide, outageGuide } from './guide'

describe('procédure des échecs de la nuit', () => {
  it('dit le sens, rassure sur le site et donne l’action', () => {
    const t = failureGuide('sauvegarde', 'Sauvegarde de la base', 'timeout')
    expect(t).toMatch(/copie de secours/)
    expect(t).toMatch(/Le site marche/)
    expect(t).toMatch(/Relancer/)
    expect(t).toMatch(/timeout/)
  })
  it('a un texte par défaut', () => {
    expect(failureGuide('inconnue', 'X', 'e')).toMatch(/travail de la nuit/)
  })
  it('explique une panne de base sans jargon', () => {
    expect(outageGuide('ECONNREFUSED')).toMatch(/base de données ne répond pas/)
  })
})
