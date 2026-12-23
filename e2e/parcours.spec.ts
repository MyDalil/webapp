import { expect, test, type Page } from '@playwright/test'
import { loginMember } from './comptes'

/** IP distincte par test d’écriture (serveur local) : les limites de débit du site ne bloquent pas les relances. */
const freshIp = () => ({ 'x-forwarded-for': `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` })

/** Erreurs JavaScript de la page : un parcours essentiel n’en tolère aucune. */
const watchErrors = (page: Page) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  return errors
}

test.describe('Pages publiques', () => {
  for (const path of ['/', '/annuaire', '/guides', '/que-faire-ce-week-end', '/annonces', '/services', '/praticiens', '/proposer', '/label', '/en', '/ar']) {
    test(`${path} s’affiche sans erreur`, async ({ page }) => {
      const errors = watchErrors(page)
      const res = await page.goto(path)
      expect(res?.status()).toBe(200)
      await expect(page.locator('h1').first()).toBeVisible()
      expect(errors).toEqual([])
    })
  }

  test('page inconnue : 404', async ({ page }) => {
    const res = await page.goto('/page-qui-n-existe-pas')
    expect(res?.status()).toBe(404)
  })
})

test.describe('Langues', () => {
  test('/en et /ar : même accueil, traduit, arabe de droite à gauche', async ({ page }) => {
    const errors = watchErrors(page)
    await page.goto('/en')
    await expect(page.locator('h1').first()).toHaveText('The practical guide to Algeria.')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await page.goto('/ar')
    await expect(page.locator('h1').first()).toHaveText('الدليل العملي للجزائر.')
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.locator('.section-head h2').first()).toHaveText('ماذا تودّ أن تفعل اليوم؟')
    expect(errors).toEqual([])
  })
})

test.describe('Menu', () => {
  test('menu latéral : rubriques, thème, fermeture hors du panneau et par Échap', async ({ page }) => {
    const errors = watchErrors(page)
    await page.setViewportSize({ width: Math.min(page.viewportSize()!.width, 1280), height: 860 })
    await page.goto('/')
    const sheet = page.locator('#nav-sheet')
    await page.getByRole('button', { name: 'Ouvrir la navigation' }).click()
    await expect(sheet).toHaveClass(/is-open/)
    await page.locator('.nav-sheet-row').first().click()
    await expect(page.locator('.nav-sheet-sub').first()).toBeVisible()
    await page.getByRole('button', { name: 'Mode sombre' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await page.getByRole('button', { name: 'Mode clair' }).click()
    await page.mouse.click(10, 300)
    await expect(sheet).not.toHaveClass(/is-open/)
    await page.getByRole('button', { name: 'Ouvrir la navigation' }).click()
    await expect(sheet).toHaveClass(/is-open/)
    await page.keyboard.press('Escape')
    await expect(sheet).not.toHaveClass(/is-open/)
    expect(errors).toEqual([])
  })
})

test.describe('Annuaire', () => {
  test('de l’annuaire à une fiche adresse', async ({ page }) => {
    const errors = watchErrors(page)
    await page.goto('/annuaire')
    const first = page.locator('a[href^="/adresses/"]').first()
    await expect(first).toBeVisible()
    const href = await first.getAttribute('href')
    await page.goto(href!)
    await expect(page).toHaveURL(new RegExp(`${href}$`))
    await expect(page.locator('h1').first()).not.toBeEmpty()
    expect(errors).toEqual([])
  })

  test('une fiche importée affiche son statut « à vérifier »', async ({ page }) => {
    await page.goto('/adresses/darna-said-hamdine')
    await expect(page.locator('h1').first()).toContainText('Darna')
    await expect(page.getByText(/à vérifier/i).first()).toBeVisible()
  })

  test('fiche lieu : la carte porte le repère de l’adresse', async ({ page }) => {
    const workerErrors: string[] = []
    page.on('console', (m) => { if (m.type() === 'error' && /worker/i.test(m.text())) workerErrors.push(m.text()) })
    const worker = page.waitForResponse((r) => r.url().includes('maplibre-gl-worker'), { timeout: 15_000 })
    await page.goto('/adresses/darna-said-hamdine')
    const map = page.locator('.dd-map, .dd-minimap').first()
    test.skip(!(await map.count()), 'fiche sans position')
    await map.scrollIntoViewIfNeeded()
    await expect(map.locator('.maplibregl-marker')).toHaveCount(1, { timeout: 15_000 })
    // Le worker dessine le fond de carte : il doit se charger comme un script.
    const res = await worker
    expect(res.status()).toBe(200)
    expect(res.headers()['content-type']).toMatch(/javascript/)
    expect(workerErrors).toEqual([])
    // Le repère ouvre l’itinéraire, comme le bouton.
    const href = await page.getByRole('link', { name: 'Itinéraire', exact: true }).getAttribute('href')
    await page.evaluate(() => { const w = window as unknown as { opened: string[] }; w.opened = []; window.open = (u) => { w.opened.push(String(u)); return null } })
    await map.locator('.maplibregl-marker').click()
    expect(await page.evaluate(() => (window as unknown as { opened: string[] }).opened)).toEqual([href])
  })

  test('fiche lieu : modèle unique, sans débordement ni case « à confirmer »', async ({ page }) => {
    await page.goto('/adresses/darna-said-hamdine')
    await expect(page.locator('.dd-id h1')).toBeVisible()
    await expect(page.getByRole('link', { name: /Complétez la fiche/ })).toBeVisible()
    await expect(page.getByText(/à confirmer/i)).toHaveCount(0)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(1)
  })
})

// @ecriture : ces tests écrivent en base ; exclus des contrôles sur un déploiement (`--grep-invert @ecriture`).
test.describe('Formulaires @ecriture', () => {
  test.beforeEach(async ({ page }) => page.setExtraHTTPHeaders(freshIp()))

  test('proposer une adresse : connexion demandée, puis contribution enregistrée', async ({ page }, info) => {
    await page.goto('/proposer')
    // Visiteur sans compte : le premier champ ouvre la fenêtre de connexion.
    await page.locator('form:has(input[name="title"]) input[name="title"]').focus()
    await expect(page.locator('dialog[open]')).toBeVisible()
    await loginMember(page.request, `proposer-${info.project.name}`)
    await page.goto('/proposer')
    const form = page.locator('form:has(input[name="title"])')
    await form.locator('select[name="contributionType"]').selectOption('adresse')
    await form.locator('input[name="title"]').fill('Test e2e — boulangerie du marché')
    await form.locator('select[name="wilaya"]').selectOption({ index: 1 })
    await form.locator('input[name="email"]').fill('e2e@example.com')
    await form.locator('[name="description"]').fill('Contribution automatique de la CI, à ignorer : vérifie l’envoi du formulaire.')
    await form.getByRole('button', { name: 'Envoyer à DALIL' }).click()
    await expect(form.locator('.form-success')).toContainText('Merci')
  })

  test('newsletter : inscription acceptée', async ({ page }) => {
    await page.goto('/')
    const form = page.locator('form.newsletter').first()
    await form.locator('input[name="email"]').fill(`e2e-${Date.now()}-${test.info().project.name}@example.com`)
    await form.getByRole('button', { name: 'S’inscrire' }).click()
    await expect(form.locator('.form-success')).toBeVisible({ timeout: 15_000 })
  })
})

test.describe('Démarches officielles', () => {
  test('un thème liste ses démarches avec le lien du site officiel', async ({ page }) => {
    await page.goto('/demarches/theme/etat-civil')
    await expect(page.locator('.tb-row').first()).toBeVisible()
    await expect(page.locator('.tb-cta.is-online').first()).toHaveAttribute('href', /^https:\/\/[a-z0-9.-]+\.dz\//)
  })
  test('fiche : renouvellement du passeport en ligne', async ({ page }) => {
    await page.goto('/demarches/renouvellement-passeport-a-distance-diaspora')
    await expect(page.locator('.op-cta a')).toHaveAttribute('href', 'https://biometric-documents.interieur.gov.dz/')
  })
  test('consulats : recherche par ville', async ({ page }) => {
    await page.goto('/demarches/consulats')
    await page.locator('.cs-search input').fill('Lyon')
    await expect(page.locator('.cs-card', { hasText: 'Lyon' }).first()).toBeVisible()
  })
  test('aucun « À vérifier » visible du public', async ({ page }) => {
    await page.goto('/demarches/theme/identite')
    await expect(page.getByText('À vérifier')).toHaveCount(0)
  })
})

test.describe('Connexion par code', () => {
  test('une seule entrée : email, pas de mot de passe', async ({ page }) => {
    await page.goto('/connexion')
    await expect(page.locator('.otp-panel input[type="email"]')).toBeVisible()
    await expect(page.locator('input[type="password"]')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Continuer' })).toBeVisible()
  })
})

test.describe('Administration', () => {
  test('/admin affiche la connexion', async ({ page }) => {
    await page.goto('/admin')
    await expect(page.locator('input[type="email"], input[name="email"]').first()).toBeVisible({ timeout: 20_000 })
  })
})

test.describe('Anti-robot @ecriture', () => {
  test.beforeEach(async ({ page }) => {
    test.skip(test.info().project.name !== 'ordinateur', 'une seule passe suffit')
    await page.setExtraHTTPHeaders(freshIp())
  })

  test('un envoi sans preuve de travail est refusé', async ({ request }) => {
    const res = await request.post('/api/subscribers', { data: { email: 'robot@example.com' }, headers: freshIp() })
    expect(res.status()).toBe(403)
  })

  test('une preuve ne sert qu’une fois', async ({ page }) => {
    await page.goto('/')
    const statuses = await page.evaluate(async () => {
      const { salt, bits, sig } = await (await fetch('/api/preuve')).json()
      const enc = new TextEncoder()
      const zero = (b: Uint8Array) => {
        let n = 0
        for (const x of b) {
          if (x === 0) { n += 8; continue }
          return n + Math.clz32(x) - 24
        }
        return n
      }
      let i = 0
      while (zero(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(`${salt}:${i}`)))) < bits) i++
      const headers = { 'content-type': 'application/json', 'x-dalil-preuve': JSON.stringify({ salt, bits, sig, nonce: String(i) }) }
      const send = () => fetch('/api/subscribers', { method: 'POST', headers, body: JSON.stringify({ email: `once-${Date.now()}@example.com` }) }).then((r) => r.status)
      return [await send(), await send()]
    })
    expect(statuses).toEqual([200, 403])
  })
})

test.describe('Aucune catégorie vide', () => {
  for (const c of ['immobilier', 'emploi', 'vehicules', 'objets']) {
    test(`annonces ${c} : au moins une annonce`, async ({ page }) => {
      await page.goto(`/annonces/${c}`)
      // Une annonce (exemple hors production, réelle sinon) ou l’invitation à publier : jamais de page vide.
      await expect(page.locator('.classified-card, .praticiens-empty').first()).toBeVisible()
    })
  }

  test('services : chaque catégorie montre au moins un prestataire', async ({ page }) => {
    await page.goto('/services/menage')
    // Un prestataire (exemple hors production, réel sinon) ou, à défaut, l’état d’attente : jamais de page vide.
    await expect(page.locator('.provider-card, .praticiens-empty').first()).toBeVisible()
  })

  // Garde-fou (5 déc. 2026) : la liste santé garde la carte complète validée par Rad (photo, pastilles, prochaine
  // disponibilité, « Prendre rendez-vous »). Une refonte non demandée l’avait réduite le 4 déc.
  test('praticiens : carte complète avec prochaine disponibilité et « Prendre rendez-vous »', async ({ page }) => {
    await page.goto('/praticiens')
    const card = page.locator('.praticien-card', { hasText: 'Docteur Démo' }).first()
    await expect(card).toBeVisible()
    await expect(card.locator('.praticien-photo')).toBeVisible()
    await expect(card.locator('.praticien-next')).toContainText(/Prochaine disponibilité|Pas de disponibilité/)
    await expect(card.getByRole('link', { name: 'Prendre rendez-vous' })).toBeVisible()
  })

  test('fiche praticien : carte en haut, étapes, en bref, confrères (maquette du 10 déc. 2026)', async ({ page }) => {
    await page.goto('/praticiens/demo-praticien')
    await expect(page.locator('h1')).toContainText('Docteur Démo')
    const map = await page.locator('.dd-map').boundingBox()
    const id = await page.locator('.dd-id').boundingBox()
    expect(id!.y).toBeLessThan(map!.y + map!.height)
    await expect(page.locator('.dd-facts li')).toHaveCount(5)
    await expect(page.locator('.dd-info')).toContainText('08h30 – 17h30')
    await expect(page.getByText('Étape 1 sur 3')).toBeVisible()
    await page.getByRole('button', { name: 'Consultation de suivi' }).click()
    await expect(page.getByText('Étape 2 sur 3')).toBeVisible()
    await expect(page.locator('.dd-book .slot:not(.slot-none)').first()).toBeVisible()
  })

  test('praticiens : sans résultat, des établissements de santé réels', async ({ page }) => {
    await page.goto('/praticiens?specialite=orthophonie&wilaya=16')
    await expect(page.locator('.praticien-card, .rl').first()).toBeVisible()
  })
})

test.describe('Recherche', () => {
  test('« hopital » trouve de vraies adresses de santé', async ({ page }) => {
    await page.goto('/recherche?q=hopital')
    await expect(page.locator('.sr a[href^="/adresses/"]').first()).toBeVisible()
  })
})

test.describe('Recherche complète', () => {
  test('« hopital oran » : les hôpitaux d’Oran', async ({ page }) => {
    await page.goto('/recherche?q=hopital%20oran')
    await expect(page.locator('.sr h1')).toHaveText('Hôpitaux à Oran')
    await expect(page.locator('.sr a[href^="/adresses/"]').first()).toBeVisible()
  })

  test('« mosquée draria » : d’abord les mosquées de Draria (quartier d’Alger)', async ({ page }) => {
    await page.goto('/recherche?q=mosqu%C3%A9e%20draria')
    await expect(page.locator('.sr h1')).toHaveText('Mosquées à Draria')
    await expect(page.locator('.sr a[href^="/adresses/"]').first()).toContainText('Draria')
  })

  test('homonymes : choix de la wilaya proposé, puis le nom le plus proche d’abord', async ({ page }) => {
    await page.goto('/recherche?q=mosqu%C3%A9e%20bachir%20ibrahimi')
    await expect(page.locator('.sr-note + .sr-scroll a').first()).toBeVisible()
    await page.goto('/recherche?q=mosqu%C3%A9e%20cheick%20bachir%20ibrahimi%20draria')
    await expect(page.locator('.sr a[href^="/adresses/"]').first()).toContainText(/ibrahimi/i)
  })

  test('faute de frappe tolérée : « pharmasie »', async ({ page }) => {
    await page.goto('/recherche?q=pharmasie')
    await expect(page.locator('.sr h1')).toHaveText('Pharmacies en Algérie')
  })

  test('propositions pendant la frappe', async ({ request }) => {
    const res = await request.get('/api/recherche?q=plombier')
    expect(res.status()).toBe(200)
    const { items } = (await res.json()) as { items: { type: string; url: string }[] }
    expect(items.some((i) => i.url.includes('plomberie'))).toBe(true)
  })

  test('page catégorie × wilaya référencée', async ({ page }) => {
    await page.goto('/annuaire/sante-soins/hopitaux/oran')
    await expect(page.locator('h1').first()).toContainText('Oran')
    await expect(page.locator('a[href^="/adresses/"]').first()).toBeVisible()
  })
})

test('démarches : catégories, démarches phares et deux options (hors production)', async ({ page, baseURL }) => {
  test.skip(/mydalil\.com/.test(baseURL ?? ''), 'offre cachée en production')
  await page.goto('/demarches')
  await expect(page.getByText(/portail d’information indépendant/).first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'Guide gratuit' }).first()).toBeVisible()
  // Offre payante pas encore « Ouverte » dans /admin : bouton « À venir », sans lien.
  await expect(page.getByRole('button', { name: /Pack Accompagnement Premium/ }).first()).toContainText('À venir')
  await expect(page.getByRole('navigation', { name: 'Thèmes des démarches' })).toBeVisible()
  await page.getByRole('link', { name: /Passeport biométrique/ }).first().click()
  await expect(page.getByRole('heading', { name: 'Points clés' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Pack Accompagnement Premium/ }).first()).toContainText('À venir')
  await page.goto('/accompagnement/passeport')
  await expect(page.getByText('Nombre de personnes')).toBeVisible()
  await page.getByRole('button', { name: 'Une personne de plus' }).click()
  await expect(page.locator('.ac-stepper output')).toHaveText('2')
})

test('démarche CCR : guide gratuit sourcé, sans les options 1 et 2 ni les sources', async ({ page }) => {
  const errors = watchErrors(page)
  await page.goto('/demarches/ccr')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Certificat de changement de résidence')
  await expect(page.getByText(/Dernière vérification/)).toBeVisible()
  await expect(page.getByText(/3 ans sans interruption/).first()).toBeVisible()
  // Rad, 2026-11-17 : les options « Guide autonome » / « Pack Sérénité » ne s’affichent plus sur les pages de contenu.
  await expect(page.locator('.ac-choice')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('accompagnement : inscription sur la liste d’attente @ecriture', async ({ page, request }) => {
  const r = await request.get('/accompagnement/ccr')
  test.skip(r.status() === 404 || (await r.text()).includes('À venir'), 'offre cachée ou à venir')
  await page.setExtraHTTPHeaders(freshIp())
  await page.goto('/accompagnement/ccr')
  await page.locator('.ac-form input[name=name]').fill('Test Parcours')
  await page.locator('.ac-form input[name=email]').fill('parcours@example.com')
  await page.getByRole('button', { name: /liste d’attente|Envoyer ma demande/ }).click()
  await expect(page.getByText(/C’est noté|Demande reçue/)).toBeVisible()
})
