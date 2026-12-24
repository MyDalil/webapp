import { createHash, randomBytes } from 'node:crypto'
import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { apiOnly, ensureAdmin, rpc } from './comptes'

const route = '/api/equipe/acces-mcp'
const callback = 'http://localhost:9874/callback'

async function connect(page: Page, request: APIRequestContext, name: string) {
  const registration = await request.post('/api/oauth/register', { data: { client_name: name, redirect_uris: [callback] } })
  expect(registration.status()).toBe(201)
  const { client_id } = await registration.json()
  const verifier = randomBytes(32).toString('base64url')
  const challenge = createHash('sha256').update(verifier).digest('base64url')
  const q = new URLSearchParams({ response_type: 'code', client_id, redirect_uri: callback, code_challenge_method: 'S256', code_challenge: challenge })
  await page.goto(`/oauth/autoriser?${q}`)
  await page.getByRole('radio', { name: /Lecture seule/ }).check()
  const returned = page.waitForRequest((req) => req.url().startsWith(callback))
  await page.getByRole('button', { name: 'Autoriser' }).click()
  const code = new URL((await returned).url()).searchParams.get('code')
  expect(code).toBeTruthy()
  const response = await request.post('/api/oauth/token', { form: { grant_type: 'authorization_code', client_id, code: code!, redirect_uri: callback, code_verifier: verifier } })
  expect(response.status()).toBe(200)
  const { access_token, refresh_token } = await response.json()
  return {
    call: async () => (await rpc(request, '/api/mcp/admin', { jsonrpc: '2.0', id: 1, method: 'tools/list' }, access_token)).status(),
    refresh: async () => (await request.post('/api/oauth/token', { form: { grant_type: 'refresh_token', client_id, refresh_token } })).status(),
    revoke: () => request.post('/api/oauth/revoke', { form: { client_id, token: refresh_token } }),
  }
}

test('Connexions IA : annuler puis couper une seule des deux connexions OAuth @ecriture', async ({ page, request }, info) => {
  test.skip(apiOnly(info.project.name), 'les deux largeurs sont testées dans la même session')
  test.setTimeout(90_000)
  expect((await request.get(route)).status()).toBe(401)
  await ensureAdmin(page.request)
  await page.route(`${callback}**`, (r) => r.fulfill({ contentType: 'text/plain', body: 'ok' }))
  const name = `Accès A ${Date.now()}`
  const a = await connect(page, request, name)
  const b = await connect(page, request, `Accès B ${Date.now()}`)
  try {
    await page.goto('/admin#acces-mcp')
    const panel = page.locator('#acces-mcp')
    const row = panel.getByRole('listitem').filter({ hasText: name })
    await expect(row).toContainText('Lecture seule')
    await expect(panel.getByRole('link', { name: 'Connecter une IA' })).toHaveAttribute('href', '/api/mcp/admin')
    const { id } = (await (await page.request.get(route)).json()).find((c: { client: string }) => c.client === name)
    const csrf = await page.request.post(route, { headers: { origin: 'https://exemple.invalid' }, data: { id, confirmed: true } })
    expect(csrf.status()).toBe(403)
    for (const width of [375, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await row.getByRole('button', { name: /Couper l’accès/ }).click()
      expect(await panel.evaluate((p) => p.scrollWidth <= p.clientWidth + 1)).toBe(true)
      await row.getByRole('button', { name: 'Annuler' }).click()
    }
    expect(await a.call()).toBe(200)
    await row.getByRole('button', { name: /Couper l’accès/ }).click()
    await row.getByRole('button', { name: 'Confirmer la coupure' }).click()
    await expect(panel.getByRole('status')).toContainText('coupée')
    await expect(row).toHaveCount(0)
    expect(await a.call()).toBe(401)
    expect(await a.refresh()).toBe(400)
    expect(await b.call()).toBe(200)
  } finally {
    await Promise.all([a.revoke(), b.revoke()])
  }
})
