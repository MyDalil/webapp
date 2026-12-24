import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { categoryBySlug } from './platform/referentiel/slug'
import { directCategory } from './platform/referentiel/slugify'

/** Tous les liens « ?category= » du menu, des rubriques et des textes : chacun mène à une vraie page de catégorie (24 déc. 2026). */
const files = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? files(join(d, f)) : /\.(json|tsx?)$/.test(f) && !/\.test\./.test(f) ? [join(d, f)] : []))
// pages/annuaire.json : ancien texte de /annuaire, plus affiché.
const links = files('src').filter((f) => !f.endsWith('pages/annuaire.json')).flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/\/annuaire\/[a-z-]+\?[^"'`\s$]*category=[^"'`$<]+(?=["'`])/g)].map((m) => ({ f, href: m[0].replace(/&amp;/g, '&') })))

describe('liens de catégorie', () => {
  it('une catégorie = une seule page, quel que soit le lien', () => {
    expect(links.length).toBeGreaterThan(10)
    const perdus = links.filter(({ href }) => {
      const m = /^\/annuaire\/([^/]+)\/([^/?]+)/.exec(directCategory(href) ?? '')
      return !m || !categoryBySlug(m[1], m[2])
    })
    expect(perdus).toEqual([])
  })
  it('garde les autres filtres', () => {
    expect(directCategory('/annuaire/sante-soins?category=Laboratoires&wilaya=16')).toBe('/annuaire/sante-soins/laboratoires?wilaya=16')
    expect(directCategory('/annuaire/sante-soins?wilaya=16')).toBeNull()
    expect(directCategory('/annuaire/sante-soins')).toBeNull()
  })
})
