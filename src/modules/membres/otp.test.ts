import { beforeEach, describe, expect, it, vi } from 'vitest'

// Base simulée : comptes publics (`members`) et comptes de l’équipe (`users`).
const db = { members: [] as string[], users: [] as string[] }
const created: unknown[] = []
const sent: { to: string; subject: string; html: string }[] = []
const fakePayload = {
  count: async ({ collection, where }: { collection: 'members' | 'users'; where: { email: { equals: string } } }) => ({
    totalDocs: db[collection].filter((e) => e === where.email.equals).length,
  }),
  find: async ({ collection, where }: { collection: 'members' | 'users'; where: { email: { equals: string } } }) => ({
    docs: db[collection].filter((e) => e === where.email.equals).map((email, i) => ({ id: i + 1, email })),
  }),
  create: async (a: unknown) => {
    created.push(a)
    return { id: 99 }
  },
}

vi.mock('server-only', () => ({}))
vi.mock('@/platform/http', () => ({
  payload: async () => fakePayload,
  clean: (v: unknown, n: number) => String(v ?? '').trim().slice(0, n),
  isEmail: (v: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v),
}))
vi.mock('@/platform/mail', () => ({
  SITE: 'https://preview.mydalil.com',
  esc: (s: unknown) => String(s),
  layout: (title: string, body: string, cta?: { href: string }) => `${title}${body}${cta?.href ?? ''}`,
  send: async (to: string, subject: string, html: string) => {
    sent.push({ to, subject, html })
  },
}))
vi.mock('@/platform/security/rateLimit', () => ({ hit: async () => 0 }))
process.env.PAYLOAD_SECRET = 'secret-de-test-assez-long-0123456789'

const { sendCode, completeSignup } = await import('./otp')
const { makeTicket } = await import('./otpCore')

const TEAM = 'equipe@exemple.com'

beforeEach(() => {
  db.members = []
  db.users = [TEAM]
  created.length = 0
  sent.length = 0
})

describe('connexion par code : adresse d’un compte de l’équipe', () => {
  it('aucun code envoyé : email avec le lien vers /admin, réponse identique à un envoi normal', async () => {
    const team = await sendCode(TEAM)
    const other = await sendCode('public@exemple.com')
    expect(team.status).toBe(200)
    expect(Object.keys(team.body).sort()).toEqual(Object.keys(other.body).sort())
    expect(team.body.known).toBe(false)
    const mail = sent.find((m) => m.to === TEAM)!
    expect(mail.subject).not.toMatch(/\d{6}/)
    expect(mail.html).toContain('https://preview.mydalil.com/admin/login')
    expect(sent.find((m) => m.to === 'public@exemple.com')!.subject).toMatch(/^\d{6} — votre code DALIL$/)
  })

  it('compte public déjà existant avec la même adresse : code envoyé comme avant', async () => {
    db.members = [TEAM]
    await sendCode(TEAM)
    expect(sent[0].subject).toMatch(/^\d{6} — votre code DALIL$/)
  })

  it('inscription refusée pour une adresse de l’équipe : aucun compte public créé', async () => {
    const ticket = makeTicket(process.env.PAYLOAD_SECRET!, TEAM)
    const r = await completeSignup({ ticket, firstName: 'A', lastName: 'B', phone: '+213 555 00 00 00', terms: true })
    expect(r.status).toBe(409)
    expect(String(r.body.error)).toContain('/admin/login')
    expect(created).toHaveLength(0)
  })
})
