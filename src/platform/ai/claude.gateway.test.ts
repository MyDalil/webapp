import { afterEach, describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
vi.mock('@vercel/oidc', () => ({ getVercelOidcToken: async () => 'jeton-oidc' }))
import { callClaude, gatewayModel, resetFreeTier } from './claude'
import { costMicros } from './models'

const ok = () => new Response(JSON.stringify({ content: [{ type: 'text', text: 'bonjour' }], usage: { input_tokens: 3, output_tokens: 2 } }), { status: 200 })

afterEach(() => {
  resetFreeTier()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('passerelle IA Vercel', () => {
  it('convertit l’identifiant du modèle', () => {
    expect(gatewayModel('claude-haiku-5-5')).toBe('anthropic/claude-haiku-5.5')
    expect(gatewayModel('anthropic/claude-sonnet-5')).toBe('anthropic/claude-sonnet-5')
  })

  it('sur Vercel : appelle la passerelle avec le jeton OIDC en Bearer', async () => {
    vi.stubEnv('VERCEL', '1')
    const fetchMock = vi.fn(async () => ok())
    vi.stubGlobal('fetch', fetchMock)
    const r = await callClaude('sys', 'salut', 50)
    expect(r?.text).toBe('bonjour')
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://ai-gateway.vercel.sh/v1/messages')
    const h = init.headers as Record<string, string>
    expect(h.authorization).toBe('Bearer jeton-oidc')
    expect(h['x-api-key']).toBeUndefined()
    expect(JSON.parse(String(init.body)).model).toBe('anthropic/claude-haiku-5.5')
    expect(r?.model).toBe('claude-haiku-5-5')
  })

  it('AI_GATEWAY_MODEL remplace seulement le modèle courant ; le modèle fort garde son identifiant', async () => {
    vi.stubEnv('VERCEL', '1')
    vi.stubEnv('AI_GATEWAY_MODEL', 'anthropic/claude-haiku-5.5')
    const fetchMock = vi.fn(async () => ok())
    vi.stubGlobal('fetch', fetchMock)
    await callClaude('sys', 'salut', 50, 9000, 'claude-sonnet-5-5')
    expect(JSON.parse(String((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body)).model).toBe('anthropic/claude-sonnet-5.5')
  })

  it('hors Vercel : Anthropic direct avec x-api-key', async () => {
    vi.stubEnv('VERCEL', '')
    vi.stubEnv('ANTHROPIC_API_KEY', 'cle-test')
    const fetchMock = vi.fn(async () => ok())
    vi.stubGlobal('fetch', fetchMock)
    await callClaude('sys', 'salut', 50)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api.anthropic.com/v1/messages')
    expect((init.headers as Record<string, string>)['x-api-key']).toBe('cle-test')
  })

  it('échec : journalisé, null ; 400 relancé une fois sans réglage d’effort', async () => {
    vi.stubEnv('VERCEL', '1')
    const err = vi.spyOn(console, 'error').mockImplementation(() => {})
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response('effort refusé', { status: 400 })).mockResolvedValueOnce(new Response('interdit', { status: 401 }))
    vi.stubGlobal('fetch', fetchMock)
    expect(await callClaude('sys', 'salut', 50)).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(JSON.parse(String((fetchMock.mock.calls[1] as unknown as [string, RequestInit])[1].body)).output_config).toBeUndefined()
    expect(err.mock.calls.some((c) => String(c[0]).includes('échec HTTP 401'))).toBe(true)
  })

  const refus = () => new Response(JSON.stringify({ error: { message: 'Free tier users do not have access to this model.' } }), { status: 403 })
  const bodyOf = (m: ReturnType<typeof vi.fn>, i: number) => JSON.parse(String((m.mock.calls[i] as unknown as [string, RequestInit])[1].body))

  it('offre gratuite : Claude refusé → modèle de secours, sans entraînement, retenu pour l’appel suivant', async () => {
    vi.stubEnv('VERCEL', '1')
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const fetchMock = vi.fn().mockResolvedValueOnce(refus()).mockImplementation(async () => ok())
    vi.stubGlobal('fetch', fetchMock)
    const r = await callClaude('sys', 'salut', 50, 9000, 'claude-sonnet-5-5')
    expect(r).toMatchObject({ text: 'bonjour', model: 'mistral/mistral-5-nano' })
    expect(bodyOf(fetchMock, 1)).toMatchObject({ model: 'mistral/mistral-5-nano', providerOptions: { gateway: { disallowPromptTraining: true } } })
    await callClaude('sys', 'encore', 50)
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(bodyOf(fetchMock, 2).model).toBe('mistral/mistral-5-nano')
    expect(costMicros(r!.model, 1_000_000, 0)).toBe(105_000)
  })

  it('offre gratuite : Claude réessayé après une heure (crédit acheté entre-temps)', async () => {
    vi.stubEnv('VERCEL', '1')
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const now = vi.spyOn(Date, 'now').mockReturnValue(1_000_000)
    const fetchMock = vi.fn().mockResolvedValueOnce(refus()).mockImplementation(async () => ok())
    vi.stubGlobal('fetch', fetchMock)
    await callClaude('sys', 'salut', 50)
    now.mockReturnValue(1_000_000 + 3600e3 + 1)
    const r = await callClaude('sys', 'salut', 50)
    expect(r?.model).toBe('claude-haiku-5-5')
    expect(bodyOf(fetchMock, 2).model).toBe('anthropic/claude-haiku-5.5')
  })

  it('autre refus 403 : pas de relais', async () => {
    vi.stubEnv('VERCEL', '1')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const fetchMock = vi.fn(async () => new Response('accès interdit', { status: 403 }))
    vi.stubGlobal('fetch', fetchMock)
    expect(await callClaude('sys', 'salut', 50)).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
