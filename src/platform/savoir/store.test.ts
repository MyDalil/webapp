import { describe, expect, it } from 'vitest'
import { bloc, MAX_CARACTERES, memeTitre, mots, pertinents, score, type Savoir } from './store'

const s = (id: number, titre: string, quand: string, extra: Partial<Savoir> = {}): Savoir => ({ id, titre, quand, consigne: 'Utiliser traiter_signalement puis publier_fiche.', portee: 'si_pertinent', statut: 'valide', ...extra })

describe('savoir-faire : sélection pour un message', () => {
  it('mots porteurs de sens, sans accents ni mots outils, pluriel retiré', () => {
    expect([...mots('Corrige les numéros de téléphone avec Saïd')]).toEqual(['corrige', 'numero', 'telephone', 'said'])
  })
  it('titre et mots-clés pèsent plus que le déclencheur', () => {
    const m = mots('numéro erroné')
    expect(score(s(1, 'Corriger un numéro', 'signalement'), m)).toBe(2)
    expect(score(s(2, 'Signalements', 'quand un numéro est faux'), m)).toBe(1)
    expect(score(s(3, 'Newsletter', 'envoi mensuel'), m)).toBe(0)
  })
  it('seuls les validés ; « toujours » d’abord ; sans rapport = exclu', () => {
    const list = [s(1, 'Newsletter du mois', 'envoi'), s(2, 'Corriger un numéro signalé', 'signalement', { usages: 5 }), s(3, 'Phrases courtes', 'toute réponse', { portee: 'toujours' }), s(4, 'Corriger un numéro', 'x', { statut: 'propose' }), s(5, 'Numéro de mairie', 'mairie', { statut: 'retire' })]
    expect(pertinents(list, 'Le numéro de la mairie est faux').map((x) => x.id)).toEqual([3, 2])
  })
  it('bornes : nombre et taille', () => {
    const many = Array.from({ length: 20 }, (_, i) => s(i + 1, `Numéro ${i}`, 'numéro'))
    expect(pertinents(many, 'numéro', 8)).toHaveLength(8)
    const big = Array.from({ length: 5 }, (_, i) => s(i + 1, `Numéro ${i}`, 'numéro', { consigne: 'x'.repeat(1500) }))
    const kept = pertinents(big, 'numéro')
    expect(kept.reduce((n, x) => n + bloc(x).length, 0)).toBeLessThanOrEqual(MAX_CARACTERES)
    expect(kept.length).toBeGreaterThan(0)
  })
  it('même titre à l’accent et à la casse près', () => {
    expect(memeTitre('Corriger un numéro !', 'corriger un NUMERO')).toBe(true)
    expect(memeTitre('Corriger un numéro', 'Corriger une adresse')).toBe(false)
  })
})
