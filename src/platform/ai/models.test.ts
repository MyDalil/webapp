import { describe, expect, it } from 'vitest'
import { AI_MODEL, budgetLevel, chooseModel, costMicros, isComplex, modelKey, monthlyBudgetMicros } from './models'

describe('tri des modèles', () => {
  it('courant → Haiku ; complexe → modèle fort ; plafond atteint → Haiku', () => {
    expect(chooseModel('numéro de la mairie de Batna', 0)).toEqual({ model: AI_MODEL, raison: 'courant' })
    expect(chooseModel('Analyse les recherches sans résultat et propose un plan', 0)).toEqual({ model: 'claude-sonnet-5-5', raison: 'complexe' })
    expect(chooseModel('Analyse les recherches sans résultat', 30_000_000)).toEqual({ model: AI_MODEL, raison: 'plafond' })
    expect(chooseModel('/fort corrige la fiche', 0, { AI_STRONG_MODEL: 'claude-opus-5-5' }).model).toBe('claude-opus-5-5')
  })

  it('complexité : mots-clés, longueur, questions multiples', () => {
    expect(isComplex('Rédige une newsletter sur les pédiatres')).toBe(true)
    expect(isComplex('x'.repeat(501))).toBe(true)
    expect(isComplex('Qui ? Où ? Quand ?')).toBe(true)
    expect(isComplex('cherche une pharmacie à Oran')).toBe(false)
  })

  it('coûts par modèle (catalogue de la passerelle) ; modèle inconnu au tarif le plus cher', () => {
    expect(modelKey('anthropic/claude-sonnet-5.5')).toBe('claude-sonnet-5-5')
    expect(costMicros('claude-haiku-5-5', 1000, 100)).toBe(150)
    expect(costMicros('anthropic/claude-sonnet-5.5', 1000, 100)).toBe(3000)
    expect(costMicros('inconnu', 1000, 100)).toBe(6000)
  })

  it('plafond 30 $ par défaut ; alerte à 80 % ; plafond à 100 %', () => {
    expect(monthlyBudgetMicros({})).toBe(30_000_000)
    expect(budgetLevel(23_999_999, 30_000_000)).toBe('ok')
    expect(budgetLevel(24_000_000, 30_000_000)).toBe('alerte')
    expect(budgetLevel(30_000_000, 30_000_000)).toBe('plafond')
  })
})
