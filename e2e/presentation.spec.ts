import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { SECTORS } from '../src/platform/referentiel/catalog'
import { categoryPath } from '../src/platform/referentiel/slug'

/**
 * Présentation (24 déc. 2026, demande de Rad) : règles contrôlées sur chaque type de page, chaque lien du menu et chaque catégorie, au téléphone et à l’ordinateur.
 * 1. Rien ne dépasse. 2. Jamais deux fois le même bouton. 3. Une liste = des lignes fines, pas de grosses cases.
 * 4. Fiche avec position : la carte est en haut, les photos dessous. 5. Aucun prix hors des annonces.
 * Toute rubrique, toute catégorie et tout lien du menu : une seule présentation (`liens du menu et catégories`).
 * 6. Boutons de 44 px au moins au téléphone (Apple, WCAG 2.5.5). 7. Texte lisible, contraste 4,5:1 (WCAG 1.4.3). 8. Lisible à 320 px (WCAG 1.4.10).
 * 9. Une photo derrière le titre de chaque page, formulaire compris (hors fiches).
 * Les règles et leurs sources : docs/regles-ui-ux.md.
 */
const PAGES = [
  '/', '/recherche?q=dentiste', '/annuaire', '/annuaire/sante-soins', '/annuaire/sante-soins/laboratoires', '/annuaire/sante-soins/dentistes/alger', '/annuaire/mosquees-priere',
  '/annuaire/culture-nature-loisirs?theme=nature', '/annuaire/administrations-services-publics/consulats', '/annuaire/restaurants-gastronomie/restaurants',
  '/praticiens', '/praticiens?wilaya=16', '/praticiens?specialite=pediatrie', '/praticiens/demo-praticien',
  '/services', '/services/menage', '/services/bricolage?activite=plomberie', '/prestataires/demo-prestataire',
  '/annonces', '/annonces/immobilier', '/annonces/emploi', '/annonces/vehicules', '/annonces/objets', '/annonces/immobilier/exemple-immobilier-appartement', '/annonces/deposer',
  '/explorer', '/vie-musulmane', '/vie-pratique', '/business-emploi', '/guides', '/guides/logement', '/guides/hajj-et-omra', '/demarches', '/demarches/passeport', '/demarches/consulats',
  '/installation', '/que-faire-ce-week-end', '/villes/alger', '/label', '/inscrire', '/proposer', '/accompagnement', '/professionnels/rejoindre', '/feedback',
  '/securite', '/mentions-legales', '/conditions-utilisation', '/confidentialite', '/cookies', '/charte-professionnels', '/credits-photos', '/connexion', '/connexion/particulier', '/onboarding',
]
const SANS_PRIX = /^\/(praticiens|services|prestataires|accompagnement)/

/** Page modèle /praticiens, fiches (carte en haut, photos dessous) et parcours connecté : pas d’en-tête photo. */
const SANS_ENTETE = /^\/(praticiens(\/.+)?$|prestataires\/.+|annonces\/[^/]+\/.+|onboarding)/

const releve = (page: Page) =>
  page.evaluate(() => {
    const vu = (e: Element) => {
      const r = e.getBoundingClientRect()
      return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'
    }
    const main = document.querySelector('main') ?? document.body
    // Un bouton répété par une liste (« Appeler » de chaque ligne) est normal : seuls comptent ceux posés hors des listes.
    const boutons = [...main.querySelectorAll('a.button, button.button')].filter((e) => vu(e) && !e.closest('.rl, li, [role="dialog"]')).map((e) => (e.textContent ?? '').trim().toLowerCase())
    const max = innerWidth < 700 ? 220 : 190
    return {
      deborde: document.documentElement.scrollWidth - innerWidth,
      doubles: boutons.filter((t, i) => t && boutons.indexOf(t) !== i),
      hautes: [...main.querySelectorAll('.rl:not(.rl-full)')].filter((e) => vu(e) && e.getBoundingClientRect().height > max).map((e) => (e.textContent ?? '').slice(0, 60)),
      petits: innerWidth < 700 ? [...main.querySelectorAll('a.button, button.button, .rl-actions a, .rl-actions button, .activity-chips a')].filter((e) => vu(e) && e.getBoundingClientRect().height < 43.5).map((e) => `${(e.textContent ?? '').trim().slice(0, 40)} ${Math.round(e.getBoundingClientRect().height)}`) : [],
      texte: (main as HTMLElement).innerText,
      // Texte trop petit : tout texte visible sous 12 px (hors exposants de sources).
      minuscules: (() => {
        const out = new Set<string>()
        const w = document.createTreeWalker(main, NodeFilter.SHOW_TEXT)
        while (w.nextNode()) {
          const e = w.currentNode.parentElement!
          if (w.currentNode.textContent!.trim() && vu(e) && !e.closest('sup, .ac-refs') && parseFloat(getComputedStyle(e).fontSize) < 11.9) out.add(`${e.tagName}.${e.className} ${w.currentNode.textContent!.trim().slice(0, 30)}`)
        }
        return [...out].slice(0, 6)
      })(),
      titres: [...main.querySelectorAll('h1')].filter(vu).map((e) => Math.round(parseFloat(getComputedStyle(e).fontSize))),
      entete: Math.round(main.querySelector('.xp-hero, .hub-hero')?.getBoundingClientRect().height ?? 0),
      photo: !!main.querySelector('.head-photo, .xp-hero, .hub-hero'),
      anciens: [...main.querySelectorAll('.directory-shell, .filter-panel, .cat-tile, .praticien-card, .classified-card, .cs-card, a[href*="?category="]')].length,
    }
  })

for (const chemin of PAGES)
  test(`présentation : ${chemin}`, async ({ page }) => {
    // Sans animation d’entrée : on mesure la page posée, pas un fondu en cours.
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const r = await page.goto(chemin)
    test.skip(r?.status() === 404, 'page absente de cette base')
    const x = await releve(page)
    expect(x.deborde, 'rien ne dépasse').toBeLessThanOrEqual(0)
    expect(x.doubles, 'bouton en double').toEqual([])
    expect(x.hautes, 'ligne trop haute').toEqual([])
    expect(x.petits, 'bouton trop petit').toEqual([])
    expect(x.minuscules, 'texte sous 12 px').toEqual([])
    expect(x.anciens, 'ancienne présentation ou lien vers une page filtrée').toBe(0)
    expect(x.titres.length, 'un seul grand titre').toBe(1)
    if (chemin !== '/') {
      expect(x.titres[0], 'taille du grand titre').toBeLessThanOrEqual(52)
      if (!SANS_ENTETE.test(new URL(page.url()).pathname)) expect(x.photo, 'photo derrière le titre').toBe(true)
      expect(x.entete, 'en-tête photo trop haut').toBeLessThanOrEqual(520)
    }
    if (SANS_PRIX.test(chemin)) expect(x.texte, 'aucun prix').not.toMatch(/\d[\d\s.,]*\s?(DA|DZD|€)(?![a-zA-Zé])/)
    const axe = await new AxeBuilder({ page }).include('main').exclude('.entry-credit').withRules(['color-contrast', 'target-size', 'button-name', 'link-name', 'image-alt', 'label', 'heading-order']).analyze()
    expect(axe.violations.map((v) => `${v.id} : ${v.nodes.slice(0, 4).map((n) => n.target.join(' ')).join(' | ')}`), 'accessibilité').toEqual([])
    await page.setViewportSize({ width: 320, height: 700 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'lisible à 320 px').toBeLessThanOrEqual(0)
  })

test('fiche avec photos : carte en haut, photos dessous', async ({ page }) => {
  await page.goto('/adresses/basilique-notre-dame-d-afrique-alger')
  const carte = page.locator('.dd-map')
  test.skip(!(await carte.count()), 'fiche absente de cette base')
  expect((await carte.boundingBox())!.y).toBeLessThan((await page.locator('.dd-id').boundingBox())!.y)
  await expect(page.locator('.dd-minimap, .dd-hero')).toHaveCount(0)
})

/** Carte de l’annuaire (24 déc. 2026) : celle de la fiche praticien, en bandeau avant la liste, avec « Autour de moi ». Fond de carte remplacé : aucun appel extérieur. */
test('annuaire : carte avant la liste, autour de moi', async ({ page, context }) => {
  const style = { version: 8, sources: {}, layers: [{ id: 'fond', type: 'background', paint: { 'background-color': '#eee' } }] }
  await context.route('**/tiles.openfreemap.org/**', (r) => r.fulfill({ json: style }))
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: 36.7525, longitude: 3.042 })
  await page.goto('/annuaire/sante-soins')
  const carte = page.locator('.dir-map')
  await expect(carte).toBeVisible()
  // Ordinateur : la liste au premier écran, la carte à côté. Téléphone : carte au-dessus, première adresse visible sans défiler.
  const [c, l] = await Promise.all(['.dir-map', '.dir-list'].map((s) => page.locator(s).first().boundingBox()))
  const vue = page.viewportSize()!
  if (vue.width > 1120) expect(c!.x).toBeGreaterThan(l!.x + l!.width - 1)
  else expect(c!.y).toBeLessThan(l!.y)
  await page.goto('/annuaire/sante-soins/laboratoires')
  const premiere = await page.locator('.dir-list .rl').first().boundingBox()
  expect(premiere!.y, 'première adresse visible sans défiler').toBeLessThan(vue.height)
  await page.goto('/annuaire/sante-soins')
  const demande = page.waitForRequest((r) => /\/api\/annuaire\?.*pos=36\.75\d%2C3\.042/.test(r.url()))
  await page.getByRole('button', { name: 'Autour de moi' }).click()
  await demande
  await expect(page.locator('.dir-head')).toContainText(/autour de vous|Aucune adresse/)
  // Hors d’Algérie : un message clair, la liste ne change pas.
  await page.reload()
  await context.setGeolocation({ latitude: 48.85, longitude: 2.35 })
  await page.getByRole('button', { name: 'Autour de moi' }).click()
  await expect(page.getByText('Vous êtes hors d’Algérie')).toBeVisible()
})

/** Chaque rubrique, chaque catégorie de l’annuaire et chaque lien du menu ouvre la présentation actuelle (24 déc. 2026). */
test('liens du menu et catégories : tous sur la présentation actuelle', async ({ page, request }, info) => {
  test.skip(info.project.name !== 'ordinateur', 'même HTML au téléphone')
  test.setTimeout(240_000)
  await page.goto('/')
  const liens = new Set(await page.evaluate(() => [...document.querySelectorAll('header a[href], main a[href], footer a[href]')].map((a) => new URL((a as HTMLAnchorElement).href)).filter((u) => u.origin === location.origin).map((u) => u.pathname + u.search)))
  for (const s of SECTORS) {
    liens.add(`/annuaire/${s.slug}`)
    for (const c of s.categories) liens.add(categoryPath(s.slug, c))
  }
  const fautes: string[] = []
  const file = [...liens].filter((u) => !/^\/(api|admin|mon-compte|espace-pro)/.test(u))
  const voir = async () => {
    for (let u = file.pop(); u; u = file.pop()) {
      const r = await request.get(u)
      const html = await r.text()
      if (r.status() !== 200) fautes.push(`${r.status()} ${u}`)
      else if (/class="[^"]*(directory-shell|filter-panel|cat-tile|praticien-card|classified-card)/.test(html)) fautes.push(`ancienne présentation ${u}`)
      else if (/^\/annuaire/.test(u) && !html.includes('praticiens dir')) fautes.push(`pas le modèle de l’annuaire ${u}`)
      else if (/href="[^"]*\/annuaire\/[^"]*\?category=/.test(html)) fautes.push(`lien vers une page filtrée ${u}`)
    }
  }
  await Promise.all([voir(), voir(), voir()])
  expect(liens.size).toBeGreaterThan(100)
  expect(fautes).toEqual([])
})
