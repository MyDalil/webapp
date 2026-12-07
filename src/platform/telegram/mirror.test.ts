import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const controls = { killSwitch: 'off', telegramEnabled: true, notifyRecipients: [] as unknown[] }
vi.mock('@/platform/controls/Controls', () => ({ getControls: async () => controls }))
vi.mock('@/platform/http', () => ({ payload: async () => ({}) }))
const api = vi.fn(async (..._a: unknown[]) => ({ ok: true as const, result: {} }))
vi.mock('./send', () => ({ botToken: () => 'jeton', telegramApi: (...a: unknown[]) => api(...a) }))

const { mirrorToOwner } = await import('./notify')

/** Comptes : 1 = Rad (admin, Telegram 100), 2 = Saïd (patron, Telegram 200), 3 = sans Telegram. */
const users: Record<number, { id: number; role: string; telegramId?: string }> = { 1: { id: 1, role: 'admin', telegramId: '100' }, 2: { id: 2, role: 'patron', telegramId: '200' }, 3: { id: 3, role: 'admin' } }
const p = {
  findByID: async ({ id }: { id: number }) => users[id] ?? null,
  find: async () => ({ docs: Object.values(users).filter((u) => u.role === 'patron' && u.telegramId) }),
} as never
const sent = () => api.mock.calls.map((c) => c[1] as { chat_id: string; text: string; reply_markup?: { inline_keyboard: unknown[][] } })

beforeEach(() => {
  api.mockClear()
  Object.assign(controls, { killSwitch: 'off', telegramEnabled: true })
})

describe('miroir Telegram : continuité sur tous les appareils du compte', () => {
  it('envoie à la seule conversation du compte, dans l’ordre', async () => {
    expect(await mirrorToOwner(p, 1, [{ text: '💻 /admin · Vous : bonjour' }, { text: 'Salam.' }])).toBe(2)
    expect(sent().map((m) => [m.chat_id, m.text])).toEqual([['100', '💻 /admin · Vous : bonjour'], ['100', 'Salam.']])
  })
  it('boutons : rappels signés de 64 octets au plus et liens https seulement', async () => {
    await mirrorToOwner(p, 1, [{ text: 'x', buttons: [[{ text: 'Publier', data: 'p.signé' }, { text: 'Trop long', data: 'x'.repeat(65) }], [{ text: 'Fiche', url: 'https://www.mydalil.com/a' }, { text: 'Piège', url: 'javascript:alert(1)' }]] }])
    expect(sent()[0].reply_markup?.inline_keyboard).toEqual([[{ text: 'Publier', callback_data: 'p.signé' }], [{ text: 'Fiche', url: 'https://www.mydalil.com/a' }]])
  })
  it('rien sans identifiant Telegram, ni quand Telegram est coupé ou tout est coupé', async () => {
    expect(await mirrorToOwner(p, 3, [{ text: 'x' }])).toBe(0)
    controls.telegramEnabled = false
    expect(await mirrorToOwner(p, 1, [{ text: 'x' }])).toBe(0)
    Object.assign(controls, { telegramEnabled: true, killSwitch: 'cut' })
    expect(await mirrorToOwner(p, 1, [{ text: 'x' }])).toBe(0)
    expect(api).not.toHaveBeenCalled()
  })
  it('skipIfNotified : pas de doublon pour un destinataire des notifications de l’équipe', async () => {
    expect(await mirrorToOwner(p, 2, [{ text: 'x' }], { skipIfNotified: true })).toBe(0)
    expect(await mirrorToOwner(p, 1, [{ text: 'x' }], { skipIfNotified: true })).toBe(1)
  })
  it('Telegram en panne : aucune erreur levée', async () => {
    api.mockRejectedValueOnce(new Error('réseau'))
    await expect(mirrorToOwner(p, 1, [{ text: 'x' }])).resolves.toBe(0)
  })
})
