import { expect, test, type APIRequestContext } from '@playwright/test'
import { solve, type Challenge } from '../src/platform/security/proofCore'
import { apiOnly, ensureAdmin, loginMember } from './comptes'

// Identité réservée à la passe locale de CI, séparée des quotas des autres scénarios.
const localNetwork = { 'x-forwarded-for': '192.0.2.93' }
async function proof(request: APIRequestContext) {
  const challenge = await request.get('/api/preuve', { headers: localNetwork })
  expect(challenge.ok()).toBe(true)
  return { ...localNetwork, 'x-dalil-preuve': JSON.stringify(solve(await challenge.json() as Challenge)) }
}

test('les cinq formulaires enregistrent un lien de partage @ecriture @formulaires-ci', async ({ request, playwright }, info) => {
  test.skip(apiOnly(info.project.name), 'une seule passe d’API suffit')
  test.skip(Boolean(process.env.E2E_BASE_URL) || process.env.DALIL_TEST_ERRORS !== '1' || Boolean(process.env.RESEND_API_KEY || process.env.TELEGRAM_BOT_TOKEN), 'réservé à la base CI isolée, sans notifications externes')

  const stamp = Date.now()
  const email = `formulaires-${stamp}@mydalil.test`
  const url = 'https://share.example.test/dossier/aAbBcCdD1234eF56'
  const admin = await playwright.request.newContext({ baseURL: String(info.project.use.baseURL) })
  const global = '/api/globals/accompagnement'
  let previousMode: string | null = null
  try {
    await ensureAdmin(admin)
    await loginMember(request, 'liens-formulaires')
    const me = await request.get('/api/members/me')
    const { user: member } = await me.json() as { user?: { id: number } }
    expect(member?.id).toBeTruthy()
    const place = await admin.post('/api/places', { data: {
      name: `Atelier Formulaires ${stamp}`, sector: 'restaurants-gastronomie', category: 'Restaurants',
      city: 'Alger', wilaya: '16', verification: 'spotted', owner: member!.id, _status: 'published',
    } })
    expect(place.ok()).toBe(true)
    const { doc } = await place.json() as { doc: { id: number } }

    const contact = `Bonjour, je joins le document de référence. ${url}`
    const description = `سلام، هذه الوثيقة لتوضيح طلبي في وهران. شكراً لكم. ${url}`
    const quote = `Hello, here is my reference for the quotation. ${url}`
    const help = `Salam, rani n7awes 3la ma3loumat 3la dossier ta3i. ${url}`
    const subject = `Contact : atelier-formulaires-${stamp}`
    const businessName = `Atelier Nour ${stamp}`
    const title = `Bibliothèque Nour ${stamp}`
    const professionalSlug = `atelier-formulaires-${stamp}`

    const send = async (path: string, data: Record<string, unknown>) => {
      const r = await request.post(`/api/${path}`, { headers: await proof(request), data })
      expect(r.ok(), `${path}: ${r.status()}`).toBe(true)
      expect(await r.json()).toMatchObject({ ok: true })
    }
    await send('contact-requests', { professionalSlug, message: contact })
    await send('applications', { businessName, category: 'Services', wilaya: 'Alger', phone: '+213550000002', email, description })
    await send('leads', { collection: 'places', id: doc.id, name: 'Visiteur Test', phone: '+213550000002', message: quote, consent: true })
    const contribution = await request.post('/api/contributions', { headers: await proof(request), multipart: {
      title, description: 'Une précision utile sur les horaires du samedi.', sourceUrl: url, email, wilaya: '16', contributionType: 'correction',
    } })
    expect(contribution.ok()).toBe(true)
    expect(await contribution.json()).toMatchObject({ ok: true })

    const settings = await admin.get(global)
    expect(settings.ok()).toBe(true)
    previousMode = ((await settings.json()) as { mode?: string }).mode ?? 'cache'
    expect((await admin.post(global, { data: { mode: 'ouvert' } })).ok()).toBe(true)
    // Pack seedé par les migrations. Le réglage est restauré après le test.
    await send('accompagnement', { pack: 'ccr', name: 'Membre Test', email, message: help })

    const one = async (collection: string, field: string, value: string) => {
      const r = await admin.get(`/api/${collection}?where[${field}][equals]=${encodeURIComponent(value)}&depth=0&limit=1`)
      expect(r.ok(), collection).toBe(true)
      const { docs } = await r.json() as { docs: unknown[] }
      expect(docs, collection).toHaveLength(1)
      return docs[0]
    }
    expect(await one('submissions', 'subject', subject)).toMatchObject({ kind: 'contact', data: { message: contact } })
    expect(await one('submissions', 'subject', businessName)).toMatchObject({ kind: 'application', data: { description } })
    expect(await one('submissions', 'subject', title)).toMatchObject({ kind: 'contribution', data: { sourceUrl: url } })
    expect(await one('leads', 'targetId', String(doc.id))).toMatchObject({ message: quote, member: member!.id })
    expect(await one('demandes-accompagnement', 'email', email)).toMatchObject({ message: help, status: 'a-contacter' })
    const profile = await request.get('/api/me')
    expect(profile.ok()).toBe(true)
    expect(await profile.json()).toMatchObject({
      contacts: expect.arrayContaining([expect.objectContaining({ professionalSlug, message: contact })]),
      applications: expect.arrayContaining([expect.objectContaining({ businessName, description })]),
    })
  } finally {
    try {
      if (previousMode !== null) expect((await admin.post(global, { data: { mode: previousMode } })).ok()).toBe(true)
    } finally {
      await admin.dispose()
    }
  }
})
