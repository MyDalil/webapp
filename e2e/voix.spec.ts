import { expect, test, type Page } from '@playwright/test'

/** Recherche à la voix (23 déc. 2026) : reconnaissance vocale du navigateur remplacée par une fausse, pilotée par le test. */
async function open(page: Page, path = '/') {
  await page.addInitScript(() => {
    class Fake {
      lang = ''
      onresult: ((e: unknown) => void) | null = null
      onend: (() => void) | null = null
      start() {
        Object.assign(window, { langueMicro: this.lang })
        ;(window as unknown as { dire: (t: string) => void }).dire = (t) => this.onresult?.({ resultIndex: 0, results: [{ isFinal: false, 0: { transcript: t } }] })
      }
      stop() {
        setTimeout(() => this.onend?.(), 20)
      }
      abort() {
        this.stop()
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

for (const [path, own] of [['/', 'Français'], ['/en', 'English'], ['/ar', 'Français']])
  test(`voix : darija au choix sur ${path}, gardée ensuite`, async ({ page }) => {
    await open(page, path)
    const micro = () => page.evaluate(() => (window as unknown as { langueMicro: string }).langueMicro)
    const langs = page.locator('.voice-langs')
    await expect(langs.getByRole('button', { name: own })).toBeVisible()
    if (path !== '/ar') await langs.getByRole('button', { name: 'Darija' }).click()
    await expect.poll(micro).toBe('ar-DZ')
    await say(page, 'وين كاين طبيب السنان في سعيدة لا لا في سطيف')
    await expect(page.locator('.voice-city')).toHaveText('سطيف')
    await page.locator('.xp-hero .search-mic').click()
    await page.locator('.voice-actions .is-yes').click()
    await expect(page).toHaveURL(/\/recherche\?q=/)
    if (path === '/ar') return
    await page.goto(path)
    await page.locator('.xp-hero .search-mic').click()
    await expect(langs.getByRole('button', { name: 'Darija' })).toHaveAttribute('aria-pressed', 'true')
  })

test('voix : changer de langue garde le texte écrit ; fermer pendant le changement laisse le micro éteint', async ({ page }) => {
  await open(page)
  await page.keyboard.press('Escape')
  await page.locator('.xp-hero .search-bar input').fill('dentiste')
  await page.locator('.xp-hero .search-mic').click()
  await page.locator('.voice-langs').getByRole('button', { name: 'Darija' }).click()
  const micro = () => page.evaluate(() => (window as unknown as { langueMicro: string }).langueMicro)
  await expect.poll(micro).toBe('ar-DZ')
  await say(page, 'في سطيف')
  await expect(page.locator('.voice-text')).toContainText('Dentiste في سطيف')
  // Même instant : retour au français, puis fermeture.
  await page.evaluate(() => {
    ;[...document.querySelectorAll<HTMLButtonElement>('.voice-langs button')].find((b) => b.textContent === 'Français')!.click()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  })
  await page.waitForTimeout(900)
  await expect(page.locator('.voice-panel')).toHaveCount(0)
  await expect(page.locator('.xp-hero .search-mic')).not.toHaveClass(/recording/)
  expect(await micro()).toBe('ar-DZ')
})

test('recherche en darija', async ({ request }) => {
  const r = await request.get('/api/recherche?q=' + encodeURIComponent('win kayen tbib snan f wahran'))
  expect((await r.json()).place).toBe('Oran')
})
