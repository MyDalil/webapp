import { expect, test } from '@playwright/test'

const locs = (xml: string) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
const PRIVATE = /\/(admin|api|mon-compte|espace|espace-pro|missions|connexion|onboarding|recherche|newsletter|login|signin|inscription|signup|mot-de-passe-oublie|compte)(\/|$)|\/annonces\/(deposer|messagerie)|\/professionnels\/espace/

test.describe('Référencement', () => {
  test.beforeEach(() => test.skip(test.info().project.name !== 'ordinateur', 'une seule passe suffit'))

  test('robots.txt répond et n’ouvre pas le site hors production', async ({ request }) => {
    const res = await request.get('/robots.txt')
    expect(res.status()).toBe(200)
    const body = await res.text()
    if (process.env.E2E_EXPECT_PRODUCTION) {
      expect(body).toContain('Sitemap:')
      expect(body).toContain('Disallow: /admin')
    } else expect(body).toMatch(/Disallow: \/\s*$/m)
  })

  test('plan du site : index, fichiers valides, aucune page privée', async ({ request }) => {
    test.setTimeout(120_000)
    const index = await request.get('/sitemap.xml')
    expect(index.status()).toBe(200)
    expect(index.headers()['content-type']).toContain('xml')
    const files = locs(await index.text())
    expect(files.length).toBeGreaterThanOrEqual(4)
    let total = 0
    for (const file of files) {
      const res = await request.get(new URL(file).pathname)
      expect(res.status(), file).toBe(200)
      const urls = locs(await res.text())
      expect(urls.length).toBeLessThanOrEqual(50_000)
      // Une seule assertion par fichier : des dizaines de milliers d’adresses par fichier.
      expect(urls.filter((u) => PRIVATE.test(new URL(u).pathname)), file).toEqual([])
      total += urls.length
    }
    expect(total).toBeGreaterThan(100)
  })

  test('plan du site : les pages listées existent', async ({ request }) => {
    const urls = locs(await (await request.get('/sitemaps/pages.xml')).text())
    for (const u of urls.slice(0, 40)) expect((await request.get(new URL(u).pathname)).status(), u).toBe(200)
  })

  test('fichier de plan inconnu : 404', async ({ request }) => {
    expect((await request.get('/sitemaps/inconnu.xml')).status()).toBe(404)
  })

  test('les alias de compte redirigent vers une seule arborescence', async ({ request }) => {
    for (const [source, destination] of [
      ['/login', '/connexion'],
      ['/inscription', '/connexion/particulier?tab=signup'],
      ['/mot-de-passe-oublie', '/connexion'],
      ['/compte', '/mon-compte'],
      ['/professionnels/espace', '/espace-pro'],
      ['/en/login', '/en/connexion'],
      ['/ar/inscription', '/ar/connexion/particulier?tab=signup'],
    ]) {
      const res = await request.get(source, { maxRedirects: 0 })
      expect(res.status(), source).toBe(308)
      const location = new URL(res.headers().location, 'https://www.mydalil.com')
      const expected = new URL(destination, 'https://www.mydalil.com')
      expect(location.pathname, source).toBe(expected.pathname)
      expect(location.search, source).toBe(expected.search)
    }
  })
})

test('l’ancienne adresse d’un doublon mène à la fiche gardée, dans la langue de la page', async ({ page, request }) => {
  for (const prefix of ['', '/ar']) {
    const kept = `${prefix}/adresses/el-kantara`
    const r = await request.get(`${kept}-q116206944`, { maxRedirects: 0 })
    expect(r.status()).toBe(308)
    // Première lecture : Next.js écrit deux fois la même adresse (rendu, puis copie du cache). Une seule destination, donc.
    const targets = r.headersArray().filter((h) => h.name.toLowerCase() === 'location').map((h) => new URL(h.value, 'https://www.mydalil.com').pathname)
    expect([...new Set(targets)]).toEqual([kept])
    // Ce que voit une personne : la bonne fiche s’ouvre.
    await page.goto(`${kept}-q116206944`)
    expect(new URL(page.url()).pathname).toBe(kept)
    await expect(page.locator('h1')).toBeVisible()
  }
  expect((await request.get('/adresses/fiche-qui-n-existe-pas', { maxRedirects: 0 })).status()).toBe(404)
})
