import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

/**
 * Présentation (24 déc. 2026, demande de Rad) : règles contrôlées sur chaque type de page, au téléphone et à l’ordinateur.
 * 1. Rien ne dépasse. 2. Jamais deux fois le même bouton. 3. Une liste = des lignes fines, pas de grosses cases.
 * 4. Fiche avec position : la carte est en haut, les photos dessous. 5. Aucun prix hors des annonces.
 * 6. Boutons de 44 px au moins au téléphone (Apple, WCAG 2.5.5). 7. Texte lisible, contraste 4,5:1 (WCAG 1.4.3). 8. Lisible à 320 px (WCAG 1.4.10).
 * Les règles et leurs sources : docs/regles-ui-ux.md.
 */
const PAGES = [
  '/', '/recherche?q=dentiste', '/annuaire', '/annuaire/sante-soins', '/annuaire/sante-soins/dentistes', '/praticiens', '/praticiens?wilaya=16', '/praticiens/demo-praticien',
  '/services', '/services/menage', '/services/bricolage', '/prestataires/demo-prestataire', '/annonces', '/annonces/immobilier', '/annonces/emploi', '/annonces/vehicules', '/annonces/objets',
  '/vie-musulmane', '/vie-pratique', '/guides', '/demarches', '/demarches/consulats', '/installation', '/que-faire-ce-week-end', '/label', '/inscrire', '/proposer', '/villes/alger', '/urgences',
]
const SANS_PRIX = /^\/(praticiens|services|prestataires|accompagnement)/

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
      hautes: [...main.querySelectorAll('.rl')].filter((e) => vu(e) && e.getBoundingClientRect().height > max).map((e) => (e.textContent ?? '').slice(0, 60)),
      petits: innerWidth < 700 ? [...main.querySelectorAll('a.button, button.button, .rl-actions a, .rl-actions button, .activity-chips a')].filter((e) => vu(e) && e.getBoundingClientRect().height < 43.5).map((e) => `${(e.textContent ?? '').trim().slice(0, 40)} ${Math.round(e.getBoundingClientRect().height)}`) : [],
      texte: (main as HTMLElement).innerText,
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
