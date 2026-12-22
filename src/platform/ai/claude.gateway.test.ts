import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
vi.mock('@vercel/oidc', () => ({ getVercelOidcToken: async () => 'jeton-oidc' }))
import { callClaude, gatewayModel } from './claude'

const ok = () => new Response(JSON.stringify({ content: [{ type: 'text', text: 'bonjour' }], usage: { input_tokens: 3, output_tokens: 2 } }), { status: 200 })

beforeEach(() => vi.stubEnv('ANTHROPIC_API_KEY', ''))
afterEach(() => {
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

  it.each(['', '1'])('clé présente : Anthropic direct avec x-api-key, sur Vercel aussi (VERCEL=%s)', async (vercel) => {
    vi.stubEnv('VERCEL', vercel)
    vi.stubEnv('ANTHROPIC_API_KEY', 'cle-test')
    const fetchMock = vi.fn(async () => ok())
    vi.stubGlobal('fetch', fetchMock)
    await callClaude('sys', 'salut', 50)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api.anthropic.com/v1/messages')
    expect((init.headers as Record<string, string>)['x-api-key']).toBe('cle-test')
    expect((init.headers as Record<string, string>).authorization).toBeUndefined()
    expect(JSON.parse(String(init.body)).model).toBe('claude-haiku-5-5')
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
})
