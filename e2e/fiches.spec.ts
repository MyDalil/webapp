import { expect, test } from '@playwright/test'

/**
 * Un seul modèle de fiche et une seule logique d’action sur tout le site (demande de Rad, 23 déc. 2026).
 * Les adresses sont prises dans l’annuaire : aucun nom de fiche n’est écrit ici.
 */
const LISTES = ['/annuaire/sante-soins/dentistes', '/annuaire/restaurants-gastronomie/restaurants', '/annuaire/mosquees-priere/mosquees', '/annuaire/administrations-services-publics/bureaux-de-poste', '/annuaire/hebergement-sejours/hotels']

for (const liste of LISTES)
  test(`fiche au modèle unique : ${liste}`, async ({ page }) => {
    await page.goto(liste)
    const first = page.locator('.place-row .rl-main').first()
    test.skip(!(await first.count()), 'aucune adresse dans cette base')
    await page.goto((await first.getAttribute('href'))!)
    await expect(page.locator('.dd-id h1')).toBeVisible()
    await expect(page.locator('.dd-acts .is-route')).toHaveAttribute('href', /google\.com\/maps\/dir/)
    await expect(page.locator('.dd-info')).toBeVisible()
    // Rien de l’ancien modèle, rien qui dépasse.
    await expect(page.locator('.pl-grid, .pl-near, .pl-facts')).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  })

test('carte d’une fiche : un appui ouvre le même itinéraire que le bouton', async ({ page }) => {
  await page.addInitScript(() => {
    window.open = ((u: string) => {
      ;(window as never as { ouvert: string }).ouvert = u
      return null
    }) as never
  })
  await page.goto('/praticiens/demo-praticien')
  const href = await page.locator('.dd-acts .is-route').getAttribute('href')
  const canvas = page.locator('.dd-map canvas')
  test.skip(!(await canvas.waitFor({ timeout: 8000 }).then(() => true, () => false)), 'WebGL absent')
  await canvas.click({ position: { x: 60, y: 60 } })
  await expect.poll(() => page.evaluate(() => (window as never as { ouvert?: string }).ouvert)).toBe(href)
})

test('« Appeler » : numéro public composé, numéro réservé après connexion', async ({ page }) => {
  await page.goto('/annuaire/sante-soins/dentistes')
  const row = page.locator('.place-row').first()
  test.skip(!(await row.count()), 'aucune adresse dans cette base')
  const reserve = page.locator('.place-row button.is-primary').first()
  if (await reserve.count()) {
    await reserve.click()
    await expect(page.locator('dialog[open]')).toBeVisible()
  }
  for (const a of await page.locator('.place-row a.is-primary').all()) expect(await a.getAttribute('href')).toMatch(/^tel:\+?\d+$/)
  // Un numéro réservé ne sort jamais dans la page.
  const api = await (await page.request.get('/api/annuaire?sector=sante-soins&category=Dentistes')).json()
  for (const p of api.places) expect(Boolean(p.appel) && Boolean(p.tel)).toBe(false)
})
