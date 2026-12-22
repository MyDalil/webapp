import { readFileSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'
import { PAGE_SEO, pageMetadata } from './pages'

const PAGES = execSync('git ls-files src/app', { encoding: 'utf8' }).split('\n').filter((f) => f.startsWith('src/app/(site)/') && f.endsWith('/page.tsx'))

/** Espaces personnels et redirections : hors des moteurs (robots.txt et connexion obligatoire). */
const PRIVATE = ['mon-compte', 'espace', 'espace-pro', 'connexion', 'onboarding', 'visio', 'missions', 'finaliser']

describe('référencement des pages', () => {
  it('chaque page indexable donne son adresse canonique et ses langues', () => {
    expect(PAGES.length).toBeGreaterThan(50)
    const bad = PAGES.filter((f) => {
      const s = readFileSync(f, 'utf8')
      if (/ficheMetadata|pageMetadata/.test(s)) return false
      return !/index: false/.test(s) && !PRIVATE.some((p) => f.includes(`/${p}/`))
    })
    expect(bad).toEqual([])
  })
  it('trois langues, longueurs lisibles dans un moteur', () => {
    for (const [route, t] of Object.entries(PAGE_SEO))
      for (const l of ['fr', 'en', 'ar'] as const) {
        expect(t[l].title.length, `${route} ${l}`).toBeLessThanOrEqual(65)
        expect(t[l].description.length, `${route} ${l}`).toBeGreaterThan(30)
        expect(t[l].description.length, `${route} ${l}`).toBeLessThanOrEqual(170)
      }
  })
  it('l’anglais et l’arabe ne désignent jamais la page française comme l’originale', async () => {
    const m = await pageMetadata('/annonces')({ params: Promise.resolve({ lang: 'ar' }) })
    expect(String(m.alternates?.canonical)).toMatch(/\/ar\/annonces$/)
    const languages = m.alternates?.languages as Record<string, string>
    expect(languages.en).toMatch(/\/en\/annonces$/)
    expect(languages['x-default']).toMatch(/com\/annonces$/)
    expect(String(m.title)).toMatch(/إعلانات/)
  })
})
