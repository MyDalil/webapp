import { expect, test } from '@playwright/test'

test('une fiche et son itinéraire restent lisibles sans WebGL2', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value(this: HTMLCanvasElement, type: string, ...args: unknown[]) {
        return type === 'webgl2' ? null : Reflect.apply(original, this, [type, ...args])
      },
    })
  })
  await page.goto('/en/adresses/timgad')
  await expect(page.locator('.map-unavailable').first()).toContainText('Map unavailable')
  await expect(page.locator('h1')).toContainText('Timgad')
  await expect(page.locator('.pl a[href*="maps/dir"]').first()).toHaveAttribute('href', /^https:/)
  expect(errors).toEqual([])
})

test('le raccourci passeport mène au dossier dédié et la candidature explique la connexion', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.xp-suggest a[href="/demarches/passeport"]')).toHaveCount(1)
  await page.goto('/professionnels/rejoindre')
  await expect(page.locator('.application-panel')).not.toContainText('ChatGPT')
  await expect(page.locator('.application-panel')).toContainText('code reçu par email')
})

test('recherche dentiste et annonces de démonstration distinctes des résultats', async ({ page }) => {
  await page.goto('/praticiens?specialite=dentiste&wilaya=16')
  const rows = page.locator('.list-block .rl', { has: page.locator('a[href*="/adresses/"]') })
  await expect(rows.first()).toBeVisible()
  expect((await rows.allTextContents()).every((text) => text.includes('Dentiste · '))).toBe(true)
  await page.goto('/annonces/immobilier?type=appartement&transaction=location')
  const real = page.locator('.section > .sr-list:not(.sponsored-list) .rl')
  await expect(page.locator('.classified-bar')).toContainText((await real.count()) ? `${await real.count()} annonce` : 'Aucune annonce disponible')
  await expect(real.filter({ has: page.locator('.rl-tag') })).toHaveCount(0)
})
