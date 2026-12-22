import { expect, test, type Page } from '@playwright/test'

/** Recherche à la voix (23 déc. 2026) : reconnaissance vocale du navigateur remplacée par une fausse, pilotée par le test. */
async function open(page: Page, path = '/') {
  await page.addInitScript(() => {
    class Fake {
      onresult: ((e: unknown) => void) | null = null
      onend: (() => void) | null = null
      start() {
        ;(window as unknown as { dire: (t: string) => void }).dire = (t) => this.onresult?.({ resultIndex: 0, results: [{ isFinal: false, 0: { transcript: t } }] })
      }
      stop() {
        setTimeout(() => this.onend?.(), 20)
      }
    }
    Object.assign(window, { SpeechRecognition: Fake, webkitSpeechRecognition: Fake })
  })
  await page.goto(path)
  await page.locator('.xp-hero .search-mic').click()
  await expect(page.locator('.voice-panel')).toBeVisible()
}
const say = (page: Page, t: string) => page.evaluate((x) => (window as unknown as { dire: (t: string) => void }).dire(x), t)

test('voix : texte en direct, correction parlée, retour, puis recherche', async ({ page }) => {
  await open(page)
  const panel = page.locator('.voice-panel')
  await say(page, 'ophtalmo à Saïda')
  await expect(panel.locator('.voice-city')).toHaveText('Saïda')
  await expect(panel.locator('.voice-note')).toContainText('non, à Sétif')
  await say(page, 'ophtalmo à Saïda non à Sétif')
  await expect(panel.locator('.voice-city')).toHaveText('Sétif')
  await expect(panel.locator('.voice-note')).toContainText('Saïda remplacé par Sétif')
  await panel.getByRole('button', { name: 'Annuler' }).click()
  await expect(panel.locator('.voice-city')).toHaveText('Saïda')
  await panel.locator('.voice-actions').getByRole('button', { name: 'Changer de ville' }).click()
  await expect(panel.locator('.voice-cities button').first()).toHaveText('Sétif')
  await panel.getByRole('button', { name: 'Toutes les wilayas' }).click()
  await expect(panel.locator('.voice-cities button')).toHaveCount(69)
  await panel.getByRole('button', { name: 'Sétif', exact: true }).click()
  await expect(page).toHaveURL(/\/recherche\?q=Ophtalmo%20%C3%A0%20S%C3%A9tif/)
})

test('voix : après un silence, la ville est vérifiée avant de chercher', async ({ page }) => {
  await open(page)
  await say(page, 'dentiste à Alger')
  await expect(page.locator('.voice-actions .is-yes')).toBeVisible({ timeout: 8000 })
  await expect(page.locator('.xp-hero .search-bar input')).toHaveValue('Dentiste à Alger')
  await page.locator('.voice-actions .is-yes').click()
  await expect(page).toHaveURL(/\/recherche\?q=Dentiste/)
})

test('voix : sans ville, le texte va dans la barre', async ({ page }) => {
  await open(page)
  await say(page, 'renouveler mon passeport')
  await page.locator('.xp-hero .search-mic').click()
  await expect(page.locator('.voice-panel')).toHaveCount(0)
  await expect(page.locator('.xp-hero .search-bar input')).toHaveValue('Renouveler mon passeport')
})

test('voix : page arabe, ville et boutons en arabe', async ({ page }) => {
  await open(page, '/ar')
  await say(page, 'طبيب فسعيدة لالا فسطيف')
  await expect(page.locator('.voice-city')).toHaveText('فسطيف')
  await page.locator('.xp-hero .search-mic').click()
  await expect(page.locator('.voice-actions .is-yes')).toHaveText('نعم')
})

test('recherche en darija', async ({ request }) => {
  const r = await request.get('/api/recherche?q=' + encodeURIComponent('win kayen tbib snan f wahran'))
  expect((await r.json()).place).toBe('Oran')
})
