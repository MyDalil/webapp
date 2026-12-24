import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ActionDef, Principal } from '@/platform/actions/types'
import { signCallback, verifyCallback } from '@/platform/telegram/callback'

vi.mock('server-only', () => ({}))
vi.mock('@/platform/mail', () => ({ SITE: 'https://www.mydalil.com' }))
// Compteurs en mémoire, même contrat que rateLimit.hit : 0 si sous la limite, sinon délai d’attente.
const counters = new Map<string, number>()
vi.mock('@/platform/security/rateLimit', () => ({
  hit: async (bucket: string, who: string, max: number) => {
    const k = `${bucket}:${who}`
    const n = (counters.get(k) ?? 0) + 1
    counters.set(k, n)
    return n > max ? 60 : 0
  },
}))
vi.mock('@/platform/controls/Controls', () => ({ getControls: async () => ({ killSwitch: 'off', telegramEnabled: true }) }))
vi.mock('@/platform/ai/vision', () => ({ readImage: async () => null }))
vi.mock('@/platform/storage/images', () => ({ cleanImage: () => ({ error: 'non testé' }) }))
const notify = vi.fn(async () => {})
const mirror = vi.fn(async (..._a: unknown[]) => 1)
vi.mock('@/platform/telegram/notify', () => ({ notifyStaff: (...a: unknown[]) => notify(...(a as [])), mirrorToOwner: (...a: unknown[]) => mirror(...a), MIRROR_LABEL: { admin: '💻 /admin', mcp: '🤖 IA (MCP)', whatsapp: '🟢 WhatsApp' } }))
vi.mock('@/platform/ai/transcribe', () => ({ transcriptionConfigured: () => false, transcribe: async () => null }))
const understand = vi.fn()
// Agent conversationnel : IA indisponible par défaut (repli sur `understand`) ; un test la branche.
const budgetedCall = vi.fn(async (..._a: unknown[]): Promise<string | null> => null)
vi.mock('./understand', () => ({ understand: (...a: unknown[]) => understand(...a) }))
vi.mock('@/platform/ai', () => ({ teamAiCall: (...a: unknown[]) => budgetedCall(...a), monthSpentMicros: async () => 0, chooseModel: () => ({ model: 'test', raison: 'courant' }) }))

const { handleInbound } = await import('./core')
const { memorySessions } = await import('./sessions')
type Button = import('./core').Button

const def = (name: string, access: ActionDef['access'], readOnly: boolean): ActionDef => ({ name, title: name, description: '', module: 't', access, readOnly, input: { type: 'object', properties: { q: { type: 'string' }, collection: { type: 'string' }, id: { type: 'integer' }, motif: { type: 'string' } } }, run: async () => null })
const ACTIONS = [def('rechercher', 'public', true), def('creer_brouillon_lieu', 'staff', false), def('publier_fiche', 'admin', false), def('rejeter_fiche', 'admin', false)]

const users: Record<string, { id: number; name: string; role: string }> = { '111': { id: 1, name: 'Saïd', role: 'patron' }, '222': { id: 2, name: 'Rédac', role: 'editor' } }
const updatedAt: Record<string, string> = {}
const payload = {
  findByID: async ({ collection, id }: { collection: string; id: number }) => ({ id, updatedAt: updatedAt[`${collection}-${id}`] ?? '2020-01-01T00:00:00Z' }),
  find: async ({ where }: { where: { telegramId?: { equals: string }; whatsappPhone?: { equals: string } } }) => {
    const key = where.telegramId?.equals ?? (where.whatsappPhone?.equals === '213555000111' ? '111' : '')
    return { docs: users[key] ? [users[key]] : [] }
  } } as never

function setup() {
  const calls: { name: string; input: unknown; principal: Principal; channel: string }[] = []
  const sent: { text: string; buttons?: Button[][] }[] = []
  const deps = {
    actionsFor: (p: Principal) => (p.kind === 'public' ? ACTIONS.filter((a) => a.access === 'public') : p.role === 'patron' || p.role === 'admin' ? ACTIONS : ACTIONS.filter((a) => a.access !== 'admin')),
    runAction: async (name: string, input: unknown, ctx: { principal: Principal; channel: string }) => {
      calls.push({ name, input, principal: ctx.principal, channel: ctx.channel })
      return name === 'rechercher' ? { results: [{ title: 'Pharmacie A', path: '/a' }] } : { summary: 'ok', collection: 'places', id: 12 }
    },
    newActionId: () => '00000000-0000-4000-8000-000000000001',
    sessions: memorySessions(),
  }
  const out = { send: async (text: string, buttons?: Button[][]) => { sent.push({ text, buttons }) } }
  return { calls, sent, deps, out }
}
const msg = (telegramId: string, extra: Record<string, unknown>) => ({ channel: 'telegram' as const, chatId: telegramId, sender: { telegramId }, ...extra })

beforeEach(() => {
  process.env.REMOTE_SIGNING_SECRET = 'test'
  counters.clear()
  for (const k of Object.keys(updatedAt)) delete updatedAt[k]
  notify.mockClear()
  mirror.mockClear()
  understand.mockReset()
})

describe('connexions MCP sur Telegram', () => {
  const connection = { id: 12, client: 'Claude Code', rights: 'Lecture', lastUsedAt: '2026-12-01T10:00:00Z', expiresAt: '2027-01-01T10:00:00Z' }
  async function choisir() {
    const { sent, deps, out } = setup()
    const runAction = vi.fn(async (name: string, _input: unknown, _ctx: unknown) =>
      name === 'mes_connexions_mcp' ? [connection] : { summary: 'Connexion coupée.' })
    const send = async (id: string, extra: Record<string, unknown>) => {
      await handleInbound(payload, msg(id, extra), { ...deps, runAction }, out)
      return sent.at(-1)!
    }
    const list = await send('111', { text: '/acces' })
    expect(list.text).toContain('Claude Code')
    const next = list.buttons?.flat().find((b) => b.data)?.data
    expect((await send('222', { callback: next })).text).toContain('compte')
    const prompt = await send('111', { callback: next })
    expect(prompt.text).toContain('Claude Code')
    expect(runAction.mock.calls.map(([name]) => name)).toEqual(['mes_connexions_mcp', 'mes_connexions_mcp'])
    const choose = (word: string) => prompt.buttons?.flat().find((b) => b.text.includes(word))?.data
    return { send, runAction, confirm: choose('Confirmer'), cancel: choose('Annuler') }
  }
  it('réserve le clic à son propriétaire, demande une confirmation et bloque le rejeu', async () => {
    const { send, runAction, confirm } = await choisir()
    expect(confirm).toBeTruthy()
    expect((await send('222', { callback: confirm })).text).toContain('compte')
    expect((await send('111', { callback: confirm + 'a' })).text).toContain('invalide')
    expect((await send('111', { callback: confirm })).text).toContain('coupée')
    expect(runAction).toHaveBeenLastCalledWith('couper_connexion_mcp', { id: 12 }, expect.objectContaining({ confirmed: true, principal: expect.objectContaining({ userId: 1 }) }))
    expect((await send('111', { callback: confirm })).text).toContain('Déjà utilisé')
    expect(runAction).toHaveBeenCalledTimes(3)
  })
  it('annuler invalide le bouton de confirmation sans couper la connexion', async () => {
    const { send, runAction, confirm, cancel } = await choisir()
    expect((await send('111', { callback: cancel })).text).toContain('conservée')
    expect((await send('111', { callback: confirm })).text).toContain('Déjà utilisé')
    expect(runAction).toHaveBeenCalledTimes(2)
  })
  it('donne accès aux anciennes connexions sur le téléphone même au-delà de huit applications', async () => {
    const t = setup()
    const rows = Array.from({ length: 10 }, (_, index) => ({ ...connection, id: index + 1 }))
    const deps = { ...t.deps, runAction: async () => rows }
    await handleInbound(payload, msg('111', { text: '/acces' }), deps, t.out)
    const next = t.sent[0].buttons?.flat().find((b) => b.text.startsWith('Voir la suite'))?.data
    expect(t.sent[0].text).not.toContain('N° 9')
    await handleInbound(payload, msg('111', { callback: next }), deps, t.out)
    expect(t.sent[1].text).toContain('N° 9')
    expect(t.sent[1].text).toContain('N° 10')
    expect(t.sent[1].buttons?.flat().filter((b) => b.data)).toHaveLength(2)
  })
  it('refuse une confirmation via WhatsApp même pour le même titulaire', async () => {
    const t = setup()
    const callback = signCallback('d', '1-12-123456789abc')!
    await handleInbound(payload, { channel: 'whatsapp', chatId: '213555000111', sender: { phone: '213555000111' }, callback }, t.deps, t.out)
    expect(t.calls).toEqual([])
    expect(t.sent[0].text).toContain('Telegram privée')
  })
  it('refuse la liste dans un groupe, hors de la discussion privée ou sans compte', async () => {
    const t = setup()
    for (const m of [msg('111', { inGroup: true }), msg('111', { chatId: '222' }), msg('999', {})]) {
      await handleInbound(payload, { ...m, text: '/acces' }, t.deps, t.out)
    }
    expect(t.calls).toEqual([])
  })
})

describe('routage public / équipe', () => {
  it('visiteur : texte libre = menu fixe à 3 boutons, sans action ni IA', async () => {
    const t = setup()
    await handleInbound(payload, msg('999', { text: 'pharmacie Oran' }), t.deps, t.out)
    expect(t.calls).toEqual([])
    expect(understand).not.toHaveBeenCalled()
    expect(t.sent[0].buttons?.flat().map((b) => b.text)).toEqual(['Chercher un établissement', 'Inscrire mon activité', 'Ouvrir mydalil.com'])
  })
  it('visiteur : /brouillon et « ajoutez … » ne créent rien ; /id donne l’identifiant', async () => {
    const t = setup()
    await handleInbound(payload, msg('999', { text: '/brouillon test' }), t.deps, t.out)
    await handleInbound(payload, msg('999', { text: 'Ajoutez la pharmacie Benali, Oran' }), t.deps, t.out)
    await handleInbound(payload, msg('999', { text: '/id' }), t.deps, t.out)
    expect(t.calls).toEqual([])
    expect(t.sent[2].text).toContain('999')
  })
  it('groupe : même Saïd est en lecture seule', async () => {
    const t = setup()
    await handleInbound(payload, msg('111', { text: '/brouillon pharmacie', inGroup: true }), t.deps, t.out)
    expect(t.calls).toEqual([])
  })
  it('équipe : écriture = brouillon (canal telegram) + boutons signés ; Publier seulement pour patron/admin', async () => {
    const t = setup()
    await handleInbound(payload, msg('111', { text: '/brouillon Pharmacie X Oran' }), t.deps, t.out)
    expect(t.calls[0]).toMatchObject({ name: 'creer_brouillon_lieu', channel: 'telegram', principal: { kind: 'staff', role: 'patron' } })
    expect(t.sent[0].buttons?.[0].map((b) => b.text)).toEqual(['Publier', 'Corriger', 'Rejeter'])
    expect(verifyCallback(t.sent[0].buttons![0][0].data)).toEqual({ op: 'p', ref: 'places-12' })
    const e = setup()
    await handleInbound(payload, msg('222', { text: '/brouillon Pharmacie X Oran' }), e.deps, e.out)
    expect(e.sent[0].buttons?.[0].map((b) => b.text)).toEqual(['Corriger', 'Rejeter'])
  })
  it('clic Publier : patron oui, éditeur non, donnée falsifiée non', async () => {
    const t = setup()
    await handleInbound(payload, msg('111', { text: '/brouillon X' }), t.deps, t.out)
    const data = t.sent[0].buttons![0][0].data!
    await handleInbound(payload, msg('111', { callback: data }), t.deps, t.out)
    expect(t.calls[1]).toMatchObject({ name: 'publier_fiche', input: { collection: 'places', id: 12 } })
    await handleInbound(payload, msg('222', { callback: data }), t.deps, t.out)
    await handleInbound(payload, msg('111', { callback: data.slice(0, -2) + 'xx' }), t.deps, t.out)
    expect(t.calls).toHaveLength(2)
  })
  it('équipe : langage naturel → action choisie par l’IA ; IA indisponible → commandes seulement', async () => {
    const t = setup()
    understand.mockResolvedValueOnce({ action: 'rechercher', input: { q: 'dentiste' } })
    await handleInbound(payload, msg('111', { text: 'trouve-moi un dentiste' }), t.deps, t.out)
    expect(t.calls[0]).toMatchObject({ name: 'rechercher', input: { q: 'dentiste' } })
    understand.mockResolvedValueOnce(null)
    await handleInbound(payload, msg('111', { text: 'trouve-moi un dentiste' }), t.deps, t.out)
    expect(t.sent.at(-1)?.text).toContain('IA indisponible')
  })
  it('vocal sans passerelle de transcription : message clair', async () => {
    const t = setup()
    await handleInbound(payload, msg('111', { voice: { load: async () => null } }), t.deps, t.out)
    expect(t.sent[0].text).toBe('Vocal non disponible, écrivez votre message.')
  })
})

describe('confirmation des actions d’administration', () => {
  it('lancer_developpement bloqué reste un échec avec la cause et la suite, même en confirmation gardée', async () => {
    const { applySigned } = await import('./core')
    const agent = { kind: 'staff', role: 'patron', userId: 1, name: 'Test' } as const
    const user = { id: 1, name: agent.name, role: agent.role }
    const definition = def('lancer_developpement', 'admin', false)
    const failure = { ok: false, summary: 'Demande n° 2 bloquée.', cause: 'GitHub indisponible.', prochaineAction: 'Reprendre le lancement n° 2.' }
    const deps = { ...setup().deps, actionsFor: () => [definition], runAction: async () => failure }
    const update = vi.fn(async () => ({}))
    const store = {
      findByID: async () => ({ statut: 'attente', createdAt: new Date().toISOString(), action: definition.name, entree: { id: 2 } }),
      update,
    } as never
    for (const ref of ['r-2', 'p-6']) {
      const result = await applySigned(store, { ok: true, op: 'x', ref, at: Math.floor(Date.now() / 1000), sig: ref }, agent, user, deps, 'telegram')
      expect(result.ok).toBe(false)
      expect(result.text).not.toContain('Fait')
      expect(result.text).toContain(failure.summary)
      expect(result.text).toContain(failure.cause)
      expect(result.text).toContain(failure.prochaineAction)
    }
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ statut: 'echec' }) }))
    expect(notify).not.toHaveBeenCalled()
  })
  it('référence de confirmation : aller-retour, refus des entrées douteuses', async () => {
    const { confirmRef, readConfirmRef } = await import('./core')
    expect(confirmRef('envoyer_newsletter', { id: 12 })).toBe('n-12')
    expect(confirmRef('restaurer', { collection: 'places', id: 7 })).toBe('s-places-7')
    expect(readConfirmRef('s-places-7')).toEqual({ name: 'restaurer', input: { id: 7, collection: 'places', confirmer: true } })
    expect(confirmRef('supprimer_donnee', { collection: 'practitioners', id: 12 })).toBe('t-practitioners-12')
    expect(readConfirmRef('t-practitioners-12')).toEqual({ name: 'supprimer_donnee', input: { id: 12, collection: 'practitioners', confirmer: true } })
    expect(confirmRef('tester_newsletter', { id: 4, confirmer: true })).toBe('y-4')
    expect(readConfirmRef('y-4')).toEqual({ name: 'tester_newsletter', input: { id: 4, confirmer: true } })
    const { pendingRef, readPendingRef } = await import('@/platform/telegram/callback')
    expect(pendingRef(42)).toBe('p-42')
    expect(readPendingRef('p-42')).toBe(42)
    expect(readConfirmRef('p-42')).toBeNull()
    expect(readPendingRef('p-places-4')).toBeNull()
    expect(confirmRef('creer_brouillon_lieu', { id: 1 })).toBeNull()
    expect(confirmRef('publier_fiche', { id: 'x' })).toBeNull()
    expect(readConfirmRef('x-1')).toBeNull()
    expect(confirmRef('valider_depense', { id: 5 })).toBe('w-5')
    expect(readConfirmRef('m-8')).toEqual({ name: 'valider_campagne', input: { id: 8, confirmer: true } })
    expect(readConfirmRef('r-2')).toEqual({ name: 'lancer_developpement', input: { id: 2, confirmer: true } })
    expect(confirmRef('importer_couts', {})).toBe('q')
    expect(readConfirmRef('q')).toEqual({ name: 'importer_couts', input: { confirmer: true } })
    expect(confirmRef('activer_abonnement', { id: 4 })).toBe('a-4')
    expect(readConfirmRef('u-4')).toEqual({ name: 'refuser_abonnement', input: { id: 4, confirmer: true } })
    expect(confirmRef('decider_revendication', { id: 9, decision: 'acceptee' })).toBe('d-ok-9')
    expect(confirmRef('decider_revendication', { id: 9 })).toBeNull()
    expect(readConfirmRef('d-no-9')).toEqual({ name: 'decider_revendication', input: { id: 9, decision: 'refusee', confirmer: true } })
    expect(readConfirmRef('d-oui-9')).toBeNull()
    expect(readConfirmRef('v-3')).toEqual({ name: 'valider_paiement', input: { id: 3, confirmer: true } })
    expect(confirmRef('valider_savoir_faire', { id: 7 })).toBe('g-7')
    expect(readConfirmRef('o-7')).toEqual({ name: 'refuser_savoir_faire', input: { id: 7, confirmer: true } })
    expect(readConfirmRef('i-7')).toEqual({ name: 'retirer_savoir_faire', input: { id: 7, confirmer: true } })
  })
  it('savoir-faire proposé : question, boutons signés Oui (valider) et Non (refuser), lien', async () => {
    const { askConfirm } = await import('./core')
    const ask = askConfirm({ name: 'valider_savoir_faire', title: 'Corriger un numéro signalé' }, { id: 7 })
    expect(ask.text).toMatch(/^Souhaites-tu que je mette ça en place \?\n« Corriger un numéro signalé » \(n° 7\)/)
    expect(ask.ref).toBe('g-7')
    expect(ask.link).toContain('/api/confirmer')
    const [oui, non] = ask.buttons![0]
    expect(oui.text).toContain('Oui')
    expect(verifyCallback(oui.data)).toEqual({ op: 'x', ref: 'g-7' })
    expect(verifyCallback(non.data)).toEqual({ op: 'x', ref: 'o-7' })
  })
})

describe('boutons signés : expiration, usage unique, fiche modifiée', () => {
  afterEach(() => vi.useRealTimers())
  it('un bouton ne sert qu’une fois', async () => {
    const t = setup()
    await handleInbound(payload, msg('111', { text: '/brouillon X' }), t.deps, t.out)
    const data = t.sent[0].buttons![0][0].data!
    await handleInbound(payload, msg('111', { callback: data }), t.deps, t.out)
    await handleInbound(payload, msg('111', { callback: data }), t.deps, t.out)
    expect(t.calls.filter((c) => c.name === 'publier_fiche')).toHaveLength(1)
    expect(t.sent.at(-1)?.text).toBe('Déjà utilisé.')
  })
  it('bouton de plus de 7 jours : « Bouton expiré. »', async () => {
    const t = setup()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-01T10:00:00Z'))
    await handleInbound(payload, msg('111', { text: '/brouillon X' }), t.deps, t.out)
    const data = t.sent[0].buttons![0][0].data!
    vi.setSystemTime(new Date('2026-11-09T10:00:00Z'))
    await handleInbound(payload, msg('111', { callback: data }), t.deps, t.out)
    expect(t.sent.at(-1)?.text).toBe('Bouton expiré.')
    expect(t.calls.filter((c) => c.name === 'publier_fiche')).toHaveLength(0)
  })
  it('fiche modifiée après l’émission du bouton : publication refusée', async () => {
    const t = setup()
    await handleInbound(payload, msg('111', { text: '/brouillon X' }), t.deps, t.out)
    const data = t.sent[0].buttons![0][0].data!
    updatedAt['places-12'] = new Date(Date.now() + 60_000).toISOString()
    await handleInbound(payload, msg('111', { callback: data }), t.deps, t.out)
    expect(t.sent.at(-1)?.text).toBe('Fiche modifiée depuis : rouvrez-la.')
    expect(t.calls.filter((c) => c.name === 'publier_fiche')).toHaveLength(0)
  })
  it('panne imprévue : « Erreur, réessayez. » à l’expéditeur, erreur remontée à la route', async () => {
    const t = setup()
    const broken = { ...t.deps, actionsFor: () => { throw new Error('base indisponible') } }
    await expect(handleInbound(payload, msg('111', { text: '/chercher x' }), broken, t.out)).rejects.toThrow('base indisponible')
    expect(t.sent.at(-1)?.text).toBe('Erreur, réessayez.')
  })
})

describe('arrêt général par la télécommande', () => {
  const ARRET = [def('etat_du_site', 'staff', true), { ...def('arreter_le_site', 'admin', false), input: { type: 'object', properties: { raison: { type: 'string' } } } }, { ...def('relancer_le_site', 'admin', false), input: { type: 'object', properties: {} } }]
  const withArret = () => {
    const t = setup()
    t.deps.actionsFor = (p: Principal) => (p.kind === 'public' ? [] : p.role === 'patron' || p.role === 'admin' ? ARRET : ARRET.filter((a) => a.access !== 'admin'))
    const confirmed: boolean[] = []
    const run = t.deps.runAction
    t.deps.runAction = async (name, input, ctx) => { confirmed.push(Boolean((ctx as { confirmed?: boolean }).confirmed)); return run(name, input, ctx) }
    return { ...t, confirmed }
  }
  it('/etat : lecture directe pour l’équipe', async () => {
    const t = withArret()
    await handleInbound(payload, msg('222', { text: '/etat' }), t.deps, t.out)
    expect(t.calls[0]).toMatchObject({ name: 'etat_du_site' })
  })
  it('/finir et /relancer : bouton Confirmer signé, puis exécution confirmée au clic (patron seulement)', async () => {
    const t = withArret()
    await handleInbound(payload, msg('111', { text: '/finir maintenance base' }), t.deps, t.out)
    expect(t.calls).toHaveLength(0)
    expect(t.sent[0].text).toContain('À confirmer : arreter_le_site')
    await handleInbound(payload, msg('111', { callback: t.sent[0].buttons![0][0].data }), t.deps, t.out)
    expect(t.calls[0]).toMatchObject({ name: 'arreter_le_site', input: {} })
    expect(t.confirmed).toEqual([true])
    await handleInbound(payload, msg('111', { text: '/relancer' }), t.deps, t.out)
    await handleInbound(payload, msg('111', { callback: t.sent.at(-1)!.buttons![0][0].data }), t.deps, t.out)
    expect(t.calls[1]).toMatchObject({ name: 'relancer_le_site', input: {} })
    // Éditeur : ni /finir ni /relancer.
    await handleInbound(payload, msg('222', { text: '/finir' }), t.deps, t.out)
    expect(t.sent.at(-1)?.text).toContain('indisponible')
  })
  it('références sans numéro : aller-retour et refus des modes non prévus', async () => {
    const { confirmRef, readConfirmRef } = await import('./core')
    expect(confirmRef('arreter_le_site', {})).toBe('h')
    expect(readConfirmRef('h')).toEqual({ name: 'arreter_le_site', input: { confirmer: true } })
    expect(confirmRef('relancer_le_site', {})).toBe('l')
    expect(readConfirmRef('h-cut')).toBeNull()
    expect(readConfirmRef('l')).toEqual({ name: 'relancer_le_site', input: { confirmer: true } })
    expect(readConfirmRef('h-12')).toBeNull()
  })
})

describe('agent conversationnel (4 déc. 2026)', () => {
  afterEach(() => budgetedCall.mockReset())
  it('plusieurs étapes en un message : lire, préparer un brouillon ; publier = proposé, jamais exécuté', async () => {
    const turns = ['{"action":"rechercher","input":{"q":"mairie Batna"}}', '{"action":"creer_brouillon_lieu","input":{"q":"x"}}', '{"action":"publier_fiche","input":{"collection":"places","id":12}}', '{"final":"Brouillon prêt. Publication à confirmer."}']
    budgetedCall.mockImplementation(async () => turns.shift() ?? null)
    const t = setup()
    await handleInbound(payload, msg('111', { text: 'Corrige la fiche de la mairie de Batna' }), t.deps, t.out)
    expect(t.calls.map((c) => c.name)).toEqual(['rechercher', 'creer_brouillon_lieu'])
    expect(understand).not.toHaveBeenCalled()
    expect(t.sent[0].text).toBe('Brouillon prêt. Publication à confirmer.')
    const all = t.sent.map((s) => s.text).join('\n')
    expect(all).toContain('/api/confirmer?d=')
    expect(t.sent.flatMap((s) => s.buttons?.flat() ?? []).map((b) => b.text)).toContain('Publier')
  })
  it('porte web (/admin) : même orchestrateur, brouillons forcés (agent), boutons signés devenus liens /api/confirmer', async () => {
    const turns = ['{"action":"creer_brouillon_lieu","input":{"q":"x"}}', '{"action":"publier_fiche","input":{"collection":"places","id":12}}', '{"final":"Brouillon prêt."}']
    budgetedCall.mockImplementation(async () => turns.shift() ?? null)
    const t = setup()
    const ctxs: { channel: string; agent?: boolean }[] = []
    const deps = { ...t.deps, runAction: async (n: string, i: unknown, c: { principal: Principal; channel: string; agent?: boolean }) => (ctxs.push(c), t.deps.runAction(n, i, c)) }
    const { converse } = await import('./core')
    const out = await converse(payload, { kind: 'staff', userId: 1, role: 'patron', name: 'Saïd' }, 'Corrige la fiche', 'admin', deps as never)
    expect(out?.[0].text).toBe('Brouillon prêt.')
    expect(ctxs).toEqual([expect.objectContaining({ channel: 'admin', agent: true })])
    const links = out!.flatMap((m) => m.links)
    expect(links.find((l) => l.text === 'Publier')?.confirm).toBeTruthy()
    expect(links.every((l) => !l.confirm?.startsWith('c.'))).toBe(true)
    expect(links.some((l) => l.text === 'Corriger')).toBe(false)
  })
  it('continuité : un tour dans /admin est recopié dans la conversation Telegram du compte (boutons signés compris)', async () => {
    const turns = ['{"action":"creer_brouillon_lieu","input":{"q":"x"}}', '{"final":"Brouillon prêt."}']
    budgetedCall.mockImplementation(async () => turns.shift() ?? null)
    const t = setup()
    const { converse } = await import('./core')
    await converse(payload, { kind: 'staff', userId: 1, role: 'patron', name: 'Saïd' }, 'Corrige la fiche', 'admin', t.deps as never)
    expect(mirror).toHaveBeenCalledOnce()
    const [, userId, copies] = mirror.mock.calls[0] as [unknown, number, { text: string; buttons?: Button[][] }[]]
    expect(userId).toBe(1)
    expect(copies[0].text).toBe('💻 /admin · Vous : Corrige la fiche')
    expect(copies[1].text).toBe('Brouillon prêt.')
    expect(copies.flatMap((c) => c.buttons?.flat() ?? []).map((b) => b.text)).toContain('Publier')
  })
  it('continuité : un message Telegram n’est pas recopié (Telegram synchronise déjà ses appareils)', async () => {
    const turns = ['{"final":"Salam."}']
    budgetedCall.mockImplementation(async () => turns.shift() ?? null)
    const t = setup()
    await handleInbound(payload, msg('111', { text: 'Salam' }), t.deps, t.out)
    expect(t.sent[0].text).toBe('Salam.')
    expect(mirror).not.toHaveBeenCalled()
  })
  it('continuité : un échange WhatsApp de l’équipe est recopié sur Telegram ; un visiteur jamais', async () => {
    const t = setup()
    await handleInbound(payload, { channel: 'whatsapp', chatId: '213555000111', sender: { phone: '213555000111' }, text: '/aide' }, t.deps, t.out)
    expect(t.sent[0].text).toContain('Salam Saïd')
    const [, userId, copies] = mirror.mock.calls[0] as [unknown, number, { text: string }[]]
    expect(userId).toBe(1)
    expect(copies.map((c) => c.text)).toEqual(['🟢 WhatsApp · Vous : /aide', t.sent[0].text])
    mirror.mockClear()
    await handleInbound(payload, { channel: 'whatsapp', chatId: '213999', sender: { phone: '213999' }, text: 'bonjour' }, t.deps, t.out)
    expect(mirror).not.toHaveBeenCalled()
  })
  it('IA indisponible : repli sur l’ancien mode (une action choisie)', async () => {
    understand.mockResolvedValueOnce({ action: 'rechercher', input: { q: 'x' } })
    const t = setup()
    await handleInbound(payload, msg('111', { text: 'cherche x' }), t.deps, t.out)
    expect(budgetedCall).toHaveBeenCalled()
    expect(t.calls.map((c) => c.name)).toEqual(['rechercher'])
  })
})

describe('confirmation universelle : bouton ET lien signé', () => {
  it('askConfirm : libellé dédié, bouton signé et lien /api/confirmer', async () => {
    const { askConfirm } = await import('./core')
    const a = askConfirm({ name: 'envoyer_reponse_signalement', title: 'Envoyer la réponse au signaleur' }, { id: 7 })
    expect(a.buttons?.[0]?.[0]?.text).toBe('Envoyer la réponse')
    expect(a.link).toMatch(/^https:\/\/www\.mydalil\.com\/api\/confirmer\?d=/)
    expect(verifyCallback(decodeURIComponent(a.link!.split('d=')[1]))?.op).toBe('x')
    const p = askConfirm({ name: 'publier_fiche', title: 'Publier' }, { collection: 'places', id: 12 })
    expect(p.ref).toBe('places-12')
    expect(verifyCallback(p.buttons![0][0].data)).toEqual({ op: 'p', ref: 'places-12' })
  })
  it('après publication d’une correction signalée : réponse proposée + « Envoyer la réponse », ou adresse demandée', async () => {
    const { reportFollowUp } = await import('./core')
    const withMail = reportFollowUp({ signalement: { id: 3, email: 'a@b.dz', reponse: 'Madame, Monsieur…' } })!
    expect(withMail.text).toContain('a@b.dz')
    expect(withMail.buttons?.[0]?.[0]?.text).toBe('Envoyer la réponse')
    const without = reportFollowUp({ signalement: { id: 3, email: null, reponse: 'Madame, Monsieur…' } })!
    expect(without.text).toContain('/reponse 3')
    expect(without.buttons).toBeUndefined()
    expect(reportFollowUp({ summary: 'ok' })).toBeNull()
  })
})

describe('test de la voix', () => {
  it('/voix démarre pour l’équipe ; un visiteur n’y a pas accès ; un vote sans test est refusé sans action', async () => {
    const t = setup()
    await handleInbound(payload, msg('111', { text: '/voix' }), t.deps, t.out)
    expect(t.sent[0].text).toContain('Test de la voix : 20 phrases')
    await handleInbound(payload, msg('999', { text: '/voix' }), t.deps, t.out)
    expect(t.sent[1].text).not.toContain('Test de la voix')
    await handleInbound(payload, msg('222', { callback: signCallback('v', '1-1') }), t.deps, t.out)
    expect(t.sent[2].text).toContain('Test terminé')
    expect(t.calls).toEqual([])
  })
})

describe('boutons de liens', () => {
  it('fiche + itinéraire pour 3 lieux au plus, puis tous les résultats', async () => {
    const { linkButtons } = await import('./core')
    const r = { page_conseillee: 'https://www.mydalil.com/recherche?q=x', resultats: [1, 2, 3, 4].map((i) => ({ titre: `Lieu ${i}`, url: `https://www.mydalil.com/adresses/l${i}`, itineraire: `https://www.google.com/maps/dir/?api=1&destination=l${i}` })) }
    const rows = linkButtons([r])
    expect(rows).toHaveLength(4)
    expect(rows[0]).toEqual([{ text: '📍 Lieu 1', url: 'https://www.mydalil.com/adresses/l1' }, { text: '🧭 Itinéraire', url: 'https://www.google.com/maps/dir/?api=1&destination=l1' }])
    expect(rows[3]).toEqual([{ text: '🔎 Tous les résultats', url: 'https://www.mydalil.com/recherche?q=x' }])
  })
  it('fiche consultée : ses seuls boutons ; rubriques et catégories ignorées', async () => {
    const { linkButtons } = await import('./core')
    const search = { resultats: [{ titre: 'Santé', type: 'rubrique', url: 'https://www.mydalil.com/sante' }, { titre: 'Autre', type: 'adresse', url: 'https://www.mydalil.com/adresses/autre' }] }
    expect(linkButtons([search])).toEqual([[{ text: '📍 Autre', url: 'https://www.mydalil.com/adresses/autre' }]])
    const fiche = { fiche: { titre: 'Mosquée', url: 'https://www.mydalil.com/adresses/m', itineraire: 'https://www.google.com/maps/dir/?api=1&destination=m' } }
    expect(linkButtons([search, fiche])).toHaveLength(1)
  })
})
