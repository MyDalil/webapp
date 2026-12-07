import { describe, expect, it } from 'vitest'
import { contentQuery, fold, matchTargets, searchesContent, type NavTarget } from './adminSearch'

const T: NavTarget[] = [
  { label: 'Adresses', group: 'Annuaire', href: '/admin/collections/places' },
  { label: 'Signalements', group: 'Annuaire', href: '/admin/collections/signalements' },
  { label: 'Praticiens', group: 'Santé', href: '/admin/collections/practitioners' },
  { label: 'Rendez-vous', group: 'Santé', href: '/admin/collections/appointments' },
  { label: 'Erreurs du site', group: 'Système', href: '/admin/collections/error-logs', keywords: 'bug panne' },
  { label: 'Validation', group: 'Outils', href: '/admin/validation' },
]

describe('recherche de /admin', () => {
  it('sans accents ni majuscules', () => {
    expect(fold('Santé — Médecins')).toBe('sante medecins')
  })

  it('trouve par libellé, catégorie ou mot-clé', () => {
    expect(matchTargets('sante', T).map((t) => t.label)).toEqual(['Praticiens', 'Rendez-vous'])
    expect(matchTargets('bug', T).map((t) => t.label)).toEqual(['Erreurs du site'])
    expect(matchTargets('rendez', T)[0].label).toBe('Rendez-vous')
  })

  it('libellé qui commence par la saisie en premier', () => {
    expect(matchTargets('s', T).map((t) => t.label).slice(0, 2)).toEqual(['Signalements', 'Erreurs du site'])
  })

  it('tous les mots doivent correspondre ; saisie vide : rien', () => {
    expect(matchTargets('annuaire adr', T).map((t) => t.label)).toEqual(['Adresses'])
    expect(matchTargets('   ', T)).toEqual([])
  })

  it('requête de fiches : titre seul, brouillons compris, saisie bornée', () => {
    const url = contentQuery({ slug: 'places', label: 'Adresses', titleField: 'name' }, ' pharmacie ')
    expect(url.startsWith('/api/places?')).toBe(true)
    const p = new URLSearchParams(url.split('?')[1])
    expect(p.get('where[name][like]')).toBe('pharmacie')
    expect(p.get('draft')).toBe('true')
    expect(p.get('select[name]')).toBe('true')
    expect(searchesContent('a')).toBe(false)
    expect(searchesContent('ab')).toBe(true)
  })
})
