import { expect, test, type Page } from '@playwright/test'

/**
 * Recherche à la voix (23 déc. 2026) : le texte s’écrit pendant qu’on parle, puis la recherche part seule. Le micro est un son
 * fabriqué par le test (`parler` / `taire`) ; `/api/voix` rend les phrases données, sans appel à l’IA.
 */
type Micro = { parler: () => void; taire: () => void; entendre: (t: string) => void }
async function micro(page: Page, path = '/', status = 200) {
  let said = ''
  await page.route('**/api/voix*', (r) => (status === 200 ? r.fulfill({ json: { text: said, ticket: 'essai' } }) : r.fulfill({ status, json: { error: 'x' } })))
  await page.addInitScript(() => {
    const w = window as unknown as Micro & Record<string, unknown>
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext()
      const gain = ctx.createGain()
      gain.gain.value = 0
      const osc = ctx.createOscillator()
      const out = ctx.createMediaStreamDestination()
      osc.connect(gain).connect(out)
      osc.start()
      w.parler = () => void (gain.gain.value = 0.4)
      w.taire = () => void (gain.gain.value = 0)
      return out.stream
    }
    // Repli : reconnaissance vocale du navigateur.
    class Fake {
      onresult: ((e: unknown) => void) | null = null
      onend: (() => void) | null = null
      start() {
        w.entendre = (t) => this.onresult?.({ resultIndex: 0, results: [{ isFinal: false, 0: { transcript: t } }] })
      }
      stop() {
        setTimeout(() => this.onend?.(), 20)
      }
    }
    Object.assign(window, { SpeechRecognition: Fake, webkitSpeechRecognition: Fake })
  })
  await page.goto(path)
  await page.locator('.xp-hero .search-mic').click()
  await page.waitForFunction(() => 'parler' in window)
  return {
    dire: async (t: string) => {
      said = t
      await page.evaluate(() => (window as unknown as Micro).parler())
    },
    taire: () => page.evaluate(() => (window as unknown as Micro).taire()),
  }
}

test('voix : texte en direct, correction parlée, puis la recherche part seule', async ({ page }) => {
  const m = await micro(page)
  await m.dire('Je recherche un ophtalmo à Saïda')
  const text = page.locator('.voice-text')
  await expect(text).toContainText('ophtalmo à')
  await expect(page.locator('.voice-city')).toHaveText('Saïda')
  await m.dire('Je recherche un ophtalmo à Saïda. Non, à Sétif.')
  await expect(page.locator('.voice-city')).toHaveText('Sétif')
  // Demande de Rad : aucun nom de langue, aucun choix à faire.
  await expect(page.locator('.search-wrap').first()).not.toContainText(/Français|Darija|Arabe|Anglais|C’est bien ça/)
  await m.taire()
  await expect(page).toHaveURL(/\/recherche\?q=/, { timeout: 8000 })
  await expect(page.locator('.sr h1')).toHaveText('Ophtalmologues à Sétif')
})

test('voix : un appui sur la ville permet de la changer', async ({ page }) => {
  const m = await micro(page)
  await m.dire('Dentiste à Saïda')
  await page.locator('.voice-city').click()
  await expect(page.locator('.voice-cities button').first()).toHaveText('Sétif')
  await page.getByRole('button', { name: 'Toutes les wilayas' }).click()
  await expect(page.locator('.voice-cities button')).toHaveCount(69)
  await page.locator('.voice-cities').getByRole('button', { name: 'Oran', exact: true }).click()
  await expect(page.locator('.sr h1')).toHaveText('Dentistes à Oran')
})

test('voix : darija comprise sans rien choisir, même sur la page arabe', async ({ page }) => {
  const m = await micro(page, '/ar')
  await m.dire('وين كاين طبيب الأسنان؟ في سعيدة. لا لا، في سطيف.')
  await expect(page.locator('.voice-text')).toContainText('سطيف')
  await m.taire()
  await expect(page).toHaveURL(/\/ar\/recherche\?q=/, { timeout: 8000 })
  await expect(page.locator('.sr h1')).toHaveText('أطباء الأسنان في سطيف')
})

test('voix : Échap garde le texte dans la barre', async ({ page }) => {
  const m = await micro(page)
  await m.dire('Renouveler mon passeport')
  await expect(page.locator('.voice-text')).toContainText('passeport')
  await page.keyboard.press('Escape')
  await expect(page.locator('.voice-panel')).toHaveCount(0)
  await expect(page.locator('.xp-hero .search-bar input')).toHaveValue('Renouveler mon passeport')
  await page.waitForTimeout(2500)
  await expect(page).toHaveURL(/\/$/)
})

test('voix : sans réponse du serveur, la reconnaissance du navigateur prend la suite', async ({ page }) => {
  const m = await micro(page, '/', 503)
  await m.dire('')
  await page.waitForFunction(() => 'entendre' in window)
  await page.evaluate(() => (window as unknown as Micro).entendre('dentiste à Alger'))
  await expect(page.locator('.voice-city')).toHaveText('Alger')
  await expect(page.locator('.sr h1')).toHaveText('Dentistes à Alger', { timeout: 10000 })
})

test('recherche en darija', async ({ request }) => {
  const r = await request.get('/api/recherche?q=' + encodeURIComponent('win kayen tbib snan f wahran'))
  expect((await r.json()).place).toBe('Oran')
})

test('résultats : une phrase entière donne une liste claire', async ({ page }) => {
  await page.goto('/recherche?q=' + encodeURIComponent('Je recherche un dentiste à Alger vers le centre'))
  await expect(page.locator('.sr h1')).toHaveText('Dentistes à Alger')
  await expect(page.locator('.sr')).not.toContainText(/Affiner|Annuaire DALIL/)
})
