import { afterEach, describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
vi.mock('@vercel/oidc', () => ({ getVercelOidcToken: async () => 'jeton-oidc' }))
const { recordAi } = vi.hoisted(() => ({ recordAi: vi.fn(async () => {}) }))
vi.mock('./budget', () => ({ recordAi }))
import { TRANSCRIBE_URL, mediaTypeOf, transcribe, transcriptionConfigured, transcriptionCost } from './transcribe'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  recordAi.mockClear()
})

describe('transcription par la passerelle Vercel (sans clé OpenAI)', () => {
  it('appelle /v4/ai/transcription-model avec le jeton OIDC, Whisper par défaut, audio en base64', async () => {
    vi.stubEnv('VERCEL', '1')
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ text: ' Corrige le numéro de la mairie ', durationInSeconds: 4.2 }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    expect(await transcribe(new Uint8Array([1, 2, 3]), 'audio/ogg')).toBe('Corrige le numéro de la mairie')
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe(TRANSCRIBE_URL)
    const h = init.headers as Record<string, string>
    expect(h.authorization).toBe('Bearer jeton-oidc')
    expect(h['ai-model-id']).toBe('openai/whisper-1')
    expect(JSON.parse(String(init.body))).toEqual({ audio: 'AQID', mediaType: 'audio/ogg' })
    expect(recordAi).toHaveBeenCalledWith('voice', null, expect.objectContaining({ model: 'openai/whisper-1', costMicros: 420 }))
  })

  it('modèle imposé : GPT-Transcribe reçoit les langues attendues', async () => {
    vi.stubEnv('VERCEL', '1')
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ text: 'salam' }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    expect(await transcribe(new Uint8Array([1]), 'audio/ogg', null, 'openai/gpt-transcribe')).toBe('salam')
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect((init.headers as Record<string, string>)['ai-model-id']).toBe('openai/gpt-transcribe')
    expect(JSON.parse(String(init.body)).providerOptions).toEqual({ openai: { languages: ['fr', 'ar'], keywords: expect.arrayContaining(['Sétif', 'Saïda', 'Tizi Ouzou']) } })
  })

  it('sans Vercel ni clé de passerelle : non configuré, null sans appel', async () => {
    vi.stubEnv('VERCEL', '')
    vi.stubEnv('AI_GATEWAY_API_KEY', '')
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    expect(transcriptionConfigured({})).toBe(false)
    expect(await transcribe(new Uint8Array([1]), 'audio/ogg')).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('échec HTTP : null ; type de média normalisé ; coût à la seconde', async () => {
    vi.stubEnv('VERCEL', '1')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal('fetch', vi.fn(async () => new Response('refus', { status: 403 })))
    expect(await transcribe(new Uint8Array([1]), 'audio/webm;codecs=opus')).toBeNull()
    expect(mediaTypeOf('audio/webm;codecs=opus')).toBe('audio/webm')
    expect(transcriptionCost('openai/whisper-1', 60)).toBe(6000)
    expect(transcriptionCost('inconnu', 1)).toBe(284)
  })
})
