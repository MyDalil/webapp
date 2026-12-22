import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const transcribe = vi.fn(async (_b: unknown, _m: string, _u: unknown, model: string): Promise<string | null> => (model === 'openai/whisper-1' ? 'texte whisper' : 'texte gpt'))
vi.mock('@/platform/ai/transcribe', () => ({ transcribe: (...a: unknown[]) => transcribe(...(a as Parameters<typeof transcribe>)) }))
const { bilanVoix, CIBLE, commandeVoix, vocalTest, voteVoix } = await import('./voix')
const { memorySessions } = await import('./sessions')
const { readCallback } = await import('@/platform/telegram/callback')
type Button = import('./core').Button

const voice = { load: async () => ({ bytes: new Uint8Array([1]), mime: 'audio/ogg' }) }
function setup() {
  const sent: { text: string; buttons?: Button[][] }[] = []
  const c = { sessions: memorySessions(), channel: 'telegram' as const, chatId: '111', send: async (text: string, buttons?: Button[][]) => { sent.push({ text, buttons }); return text } }
  const ref = (label: string) => {
    const b = sent[sent.length - 1].buttons!.flat().find((x) => x.text === label)!
    const r = readCallback(b.data)
    return r.ok ? r.ref : ''
  }
  return { c, sent, ref }
}
beforeEach(() => {
  process.env.REMOTE_SIGNING_SECRET = 'test'
  transcribe.mockClear()
})

describe('test de la voix à l’aveugle', () => {
  it('hors test : le vocal suit son chemin habituel', async () => {
    const { c } = setup()
    expect(await vocalTest(c, voice)).toBeNull()
    expect(transcribe).not.toHaveBeenCalled()
  })

  it('deux textes sans nom, vote compté pour le bon moteur, une seule fois', async () => {
    const { c, sent, ref } = setup()
    await commandeVoix(c, '')
    await vocalTest(c, voice, () => 0.9)
    expect(sent[1].text).toBe('1. texte gpt\n\n2. texte whisper')
    expect(sent[1].text).not.toMatch(/openai|GPT-Transcribe/)
    const un = ref('1 est juste')
    expect(await voteVoix(c, un)).toBe(`Noté : 1 sur ${CIBLE}. Phrase suivante.`)
    expect(await voteVoix(c, un)).toBe('Déjà noté.')
    expect(await commandeVoix(c, 'fin')).toContain('Whisper : 0 · GPT-Transcribe : 1')
    expect(await vocalTest(c, voice)).toBeNull()
  })

  it('un moteur en panne : phrase non comptée', async () => {
    const { c } = setup()
    await commandeVoix(c, '')
    transcribe.mockResolvedValueOnce(null)
    expect(await vocalTest(c, voice)).toContain('non comptée')
    expect(await commandeVoix(c, 'fin')).toBe('Test arrêté. Aucune phrase notée.')
  })

  it('à 20 phrases : résultat et fin du test', async () => {
    const { c, ref } = setup()
    await commandeVoix(c, '')
    let last = ''
    for (let i = 0; i < CIBLE; i++) {
      await vocalTest(c, voice, () => 0)
      last = await voteVoix(c, ref('2 est juste'))
    }
    expect(last).toContain('Le meilleur : GPT-Transcribe.')
    expect(await vocalTest(c, voice)).toBeNull()
  })

  it('pas de gagnant sur trop peu de phrases ou un écart faible', () => {
    expect(bilanVoix({ actuel: 1, nouveau: 5, egal: 0, aucun: 0 })).toContain('Il manque 14 phrases')
    expect(bilanVoix({ actuel: 9, nouveau: 11, egal: 0, aucun: 0 })).toContain('Trop proche')
  })
})
