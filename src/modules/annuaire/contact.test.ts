import { describe, expect, it } from 'vitest'
import { SECTORS } from '@/platform/referentiel/catalog'
import { SITE_CLIENT, SITE_SERVER } from '@/platform/i18n/siteText'
import { attendHoraires, contactTitre } from './contact'

describe('action propre à chaque catégorie', () => {
  it('chaque catégorie a un titre d’action traduit', () => {
    const missing = SECTORS.flatMap((s) => s.categories.map((c) => contactTitre(s.slug, c))).filter((t) => !SITE_CLIENT[t] && !SITE_SERVER[t])
    expect([...new Set(missing)]).toEqual([])
  })
  it('garde les spécificités', () => {
    expect(contactTitre('sante-soins', 'Dentistes')).toBe('Prendre rendez-vous')
    expect(contactTitre('restaurants-gastronomie', 'Restaurants')).toBe('Réserver une table')
    expect(contactTitre('administrations-services-publics', 'Bureaux de poste')).toBe('Contacter le service')
    expect(attendHoraires('Plages')).toBe(false)
  })
})
