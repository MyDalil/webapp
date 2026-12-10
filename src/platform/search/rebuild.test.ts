import { describe, expect, it } from 'vitest'
import { baseRows } from './rebuild'
import { isPublicSearchHref } from './publicHref'

describe('Index de recherche visible des visiteurs', () => {
  it('ne reprend pas les raccourcis de compte ou de dépôt du menu', () => {
    const urls = baseRows().map((row) => row.url)
    expect(urls).not.toContain('/mon-compte#annonces')
    expect(urls).not.toContain('/annonces/deposer')
    expect(urls).toContain('/annonces/immobilier')
    expect(urls).toContain('/explorer#territoires')
  })

  it.each(['/annuaire/sante-soins?category=M%C3%A9decins', '/praticiens?specialite=generaliste', '/demarches/consulats#paris', '/adresses/pharmacie-42', '/guides/%C3%A9cole'])('conserve le résultat public %s', (href) => {
    expect(isPublicSearchHref(href)).toBe(true)
  })

  it.each(['/mon-compte', '/espace-pro/abonnement', '/compte', '/admin', '/api/payments', '/annonces/messagerie', '/annonces/deposer', 'https://other.example.test/annuaire'])('écarte le lien hors recherche publique %s', (href) => {
    expect(isPublicSearchHref(href)).toBe(false)
  })
})
