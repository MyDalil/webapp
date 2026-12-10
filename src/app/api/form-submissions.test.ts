import { beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({
  record: vi.fn(),
  saveSession: vi.fn(),
  submitLead: vi.fn(),
  createRequest: vi.fn(),
  proofError: vi.fn(),
  guard: vi.fn(),
  readSession: vi.fn(),
  currentMember: vi.fn(),
}))

vi.mock('@/platform/http', () => ({
  json: (body: unknown, status = 200) => Response.json(body, { status }),
  fail: (error: string, status = 400) => Response.json({ error }, { status }),
  clean: (v: unknown, max = 2000) => typeof v === 'string' ? v.trim().slice(0, max) : '',
  isEmail: (v: unknown) => typeof v === 'string' && v.includes('@'),
}))
vi.mock('@/platform/security/proof', () => ({ proofError: m.proofError, isVerifiedHuman: () => true }))
vi.mock('@/platform/security/rateLimit', () => ({ guard: m.guard }))
vi.mock('@/modules/membres', () => ({ readSession: m.readSession, saveSession: m.saveSession, currentMember: m.currentMember }))
vi.mock('@/modules/messages', () => ({ record: m.record, saveContributionPhotos: vi.fn() }))
vi.mock('@/modules/accompagnement', () => ({ createRequest: m.createRequest }))
vi.mock('@/modules/pros', () => ({
  validateLead: (body: { consent?: boolean }) => body.consent === true ? { ok: true, lead: body } : { ok: false, error: 'Consentement requis.' },
  submitLead: m.submitLead,
}))
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('@payloadcms/next/routes', () => ({ REST_DELETE: vi.fn(), REST_GET: vi.fn(), REST_PATCH: vi.fn() }))

import { POST as applications } from './applications/route'
import { POST as contact } from './contact-requests/route'
import { POST as leads } from './leads/route'
import { POST as contributions } from './contributions/route'
import { POST as accompagnement } from './accompagnement/route'

const email = 'membre@example.test'
const phone = '+213 550 00 00 23'
const url = 'https://share.example.test/dossier/aAbBcCdD1234eF56'
const post = (body: Record<string, unknown> | FormData) => new Request('https://mydalil.example/api', {
  method: 'POST',
  ...(body instanceof FormData ? { body } : { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }),
})
const contributionBody = (description: string) => {
  const fd = new FormData()
  for (const [k, v] of Object.entries({ title: 'Bibliothèque Nour', sourceUrl: url, description, email })) fd.set(k, v)
  return fd
}

beforeEach(() => {
  vi.resetAllMocks()
  m.readSession.mockResolvedValue({ id: 8, sid: 'fixture', state: { applications: [], contacts: [] } })
  m.currentMember.mockResolvedValue({ id: 8, email })
  m.record.mockResolvedValue(24)
  m.submitLead.mockResolvedValue({ ok: true })
  m.createRequest.mockResolvedValue({ ok: true, waitlist: false })
  m.proofError.mockResolvedValue(null)
})

describe.each([
  ['français', 'Bonjour, voici le document qui précise mon besoin.'],
  ['arabe', 'السلام عليكم، هذه الوثيقة لتوضيح طلبي في وهران. شكراً لكم.'],
  ['darija', 'Salam, rani n7awes 3la ma3loumat 3la had l-mawdou3 f Dzayer.'],
  ['anglais', 'Hello, I am sharing the reference for my request.'],
])('Envoi en %s avec lien de partage', (_lang, text) => {
  const message = text + ' ' + url

  it('enregistre le contact et son suivi membre', async () => {
    const professionalSlug = 'atelier-hydra'
    const res = await contact(post({ professionalSlug, message }))
    expect(res.ok).toBe(true)
    expect(m.record).toHaveBeenCalledExactlyOnceWith('contact', expect.any(String), { professionalSlug, message }, undefined, 'fixture')
    expect(m.saveSession).toHaveBeenCalledOnce()
  })

  it('enregistre la candidature et son suivi membre', async () => {
    const res = await applications(post({ businessName: 'Northstar LLC', email, description: message }))
    expect(res.ok).toBe(true)
    expect(m.record).toHaveBeenCalledExactlyOnceWith('application', 'Northstar LLC', expect.objectContaining({ description: message }), email, 'fixture', { ack: true })
    expect(m.saveSession).toHaveBeenCalledOnce()
  })

  it('enregistre le devis avec le consentement intact', async () => {
    const res = await leads(post({ collection: 'providers', id: '18', name: 'Yacine', email, phone, message, consent: true }))
    expect(res.ok).toBe(true)
    expect(m.submitLead).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ message, consent: true }), { memberId: 8 })
  })

  it('enregistre la contribution avec le lien dans le champ source', async () => {
    const res = await contributions(post(contributionBody(text)))
    expect(res.ok).toBe(true)
    expect(m.record).toHaveBeenCalledExactlyOnceWith('contribution', 'Bibliothèque Nour', expect.objectContaining({ sourceUrl: url, description: text }), email, 'fixture', { ack: true })
  })

  it('enregistre la demande d’accompagnement sans simuler une liste d’attente', async () => {
    const res = await accompagnement(post({ pack: 'ccr', name: 'Nadia', email, message }))
    expect(await res.json()).toEqual({ ok: true, waitlist: false })
    expect(m.createRequest).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ message, pack: 'ccr' }))
  })
})

describe.each([applications, contact, leads, contributions, accompagnement])('Protections des formulaires', (handler) => {
  it('refuse une preuve absente ou invalide sans persister', async () => {
    m.proofError.mockResolvedValue('Vérification requise')
    expect((await handler(post({}))).status).toBe(403)
    expect(m.record).not.toHaveBeenCalled()
    expect(m.submitLead).not.toHaveBeenCalled()
    expect(m.createRequest).not.toHaveBeenCalled()
  })

  it('respecte un refus de débit sans lancer de vérification supplémentaire', async () => {
    m.guard.mockResolvedValue(new Response(null, { status: 429 }))
    expect((await handler(post({}))).status).toBe(429)
    expect(m.proofError).not.toHaveBeenCalled()
  })
})
