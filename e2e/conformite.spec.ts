import { expect, test } from '@playwright/test'
import { apiOnly, ensureAdmin, loginMember } from './comptes'

/** Mise en règle du 23 déc. 2026 : ce que la loi demande est contrôlé par le serveur, pas seulement par l’écran. */
test.describe('Conformité', () => {
  test.beforeEach(({}, info) => test.skip(apiOnly(info.project.name)))

  test('rendez-vous pour un enfant : l’accord du représentant légal est exigé @ecriture', async ({ page }, info) => {
    await loginMember(page.request, `enfant-${info.project.name}`)
    expect((await page.request.post('/api/compte/proches', { data: { firstName: 'Inès', birthDate: '2018-05-04', sex: 'Femme' } })).status()).toBe(201)
    const days = ((await (await page.request.get('/api/rdv/creneaux?praticien=demo-praticien&days=5&mode=cabinet&motif=' + encodeURIComponent('Première consultation') + `&from=${new Date(Date.now() + 6 * 864e5).toISOString().slice(0, 10)}`)).json()) as { days: { slots: { start: string }[] }[] }).days
    const start = days.flatMap((d) => d.slots).at(-1)!.start
    const body = { praticien: 'demo-praticien', start, mode: 'cabinet', motif: 'Première consultation', consent: true, pour: 'Inès' }
    const refus = await page.request.post('/api/rdv', { data: body })
    expect(refus.status()).toBe(400)
    expect(((await refus.json()) as { error: string }).error).toContain('représentant légal')
    // L’écran montre la case, et le bouton reste fermé sans elle.
    await page.goto(`/praticiens/demo-praticien?start=${encodeURIComponent(start)}&motif=${encodeURIComponent('Première consultation')}`)
    await page.getByRole('radio', { name: 'Inès' }).click()
    await expect(page.getByText('Je suis le parent ou le représentant légal de Inès.')).toBeVisible()
    await expect(page.getByText('hébergés en Allemagne', { exact: false })).toBeVisible()
    await page.locator('.auth-check input').last().check()
    await expect(page.getByRole('button', { name: /Confirmer le rendez-vous/ })).toBeDisabled()
    await page.locator('.auth-check input').first().check()
    await page.getByRole('button', { name: /Confirmer le rendez-vous/ }).click()
    await expect(page.getByText('Rendez-vous confirmé')).toBeVisible()
  })

  test('santé : ni publication sans droit d’exercer, ni place payante @ecriture', async ({ request }) => {
    await ensureAdmin(request)
    const base = { name: `Dr Test ${Date.now()}`, specialties: ['medecine-generale'], city: 'Alger', modes: ['cabinet'] }
    const refus = await request.post('/api/practitioners', { data: { ...base, status: 'published' } })
    expect(refus.status()).toBe(400)
    const ok = await request.post('/api/practitioners', { data: { ...base, status: 'published', identityVerified: true, diplomas: [{ title: 'Inscription à l’ordre', verified: true }] } })
    expect(ok.status()).toBe(201)
    const id = ((await ok.json()) as { doc: { id: number } }).doc.id
    const dates = { startsAt: new Date().toISOString(), endsAt: new Date(Date.now() + 864e5).toISOString(), paymentNote: 'test' }
    const pub = await request.post('/api/sponsorships', { data: { targetCollection: 'practitioners', targetId: String(id), kind: 'a-la-une', status: 'active', ...dates } })
    expect(pub.status()).toBe(400)
    expect(await pub.text()).toContain('publicité est interdite')
    const dentiste = ((await (await request.get('/api/places?where[category][equals]=Dentistes&limit=1&depth=0')).json()) as { docs: { id: number }[] }).docs[0]
    if (dentiste) expect((await request.post('/api/sponsorships', { data: { targetCollection: 'places', targetId: String(dentiste.id), kind: 'a-la-une', status: 'active', ...dates } })).status()).toBe(400)
    await request.delete(`/api/practitioners/${id}`)
  })

  test('annonces : objet interdit refusé, offre d’emploi déclarée @ecriture', async ({ request }) => {
    await loginMember(request, 'annonce-loi')
    const send = (f: Record<string, string>) => request.post('/api/annonces', { multipart: { priceMode: 'fixed', wilaya: '16', price: '5000', ...f } })
    const tabac = await send({ category: 'objets', subcategory: 'autres', title: 'Cartouche de cigarettes', description: 'Dix paquets neufs, remise en main propre.' })
    expect(tabac.status()).toBe(400)
    expect(await tabac.text()).toContain('tabac')
    const job = { category: 'emploi', subcategory: 'offre', title: 'Vendeur en boutique', description: 'Boutique de vêtements cherche vendeur, expérience souhaitée.' }
    expect((await send(job)).status()).toBe(400)
    expect((await send({ ...job, legalDeclared: 'on' })).status()).toBe(201)
  })

  test('pages légales : règles écrites en trois langues', async ({ page }) => {
    await page.goto('/conditions-utilisation')
    for (const t of ['Santé et professions réglementées', 'Impôts', 'Mineurs', 'Signaler un contenu illicite']) await expect(page.getByRole('heading', { name: t })).toBeVisible()
    await page.goto('/en/confidentialite')
    await expect(page.getByRole('heading', { name: 'Health appointments' })).toBeVisible()
    await page.goto('/ar/conditions-utilisation')
    await expect(page.getByRole('heading', { name: 'الضرائب' })).toBeVisible()
  })
})
