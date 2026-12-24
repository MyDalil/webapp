import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeConfig, registerClient, s256, verify } from './core'

const fixture = vi.hoisted(() => ({ user: { id: 8, collection: 'users', name: 'Compte de test', role: 'admin', hash: 'test' } }))
const cfg = makeConfig('identifiant-de-test-unique-oauth', '1', 'https://dalil.example')!
vi.mock('server-only', () => ({}))
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('@payloadcms/next/templates', () => ({ MinimalTemplate: ({ children }: { children: React.ReactNode }) => children }))
vi.mock('@/platform/http', () => ({ payload: async () => ({ auth: async () => ({ user: fixture.user }), findByID: async () => fixture.user }) }))
vi.mock('@/platform/security/rateLimit', () => ({ guard: async () => null }))
vi.mock('./server', async (importOriginal) => ({ ...await importOriginal<typeof import('./server')>(), oauthConfig: () => cfg }))

const { default: page } = await import('@/app/(payload)/oauth/autoriser/page')
const { POST } = await import('@/app/api/oauth/autoriser/route')

async function render(scope?: string) {
  const redirect_uri = 'http://127.0.0.1:4567/callback/mydalil-test'
  const client = registerClient(cfg, { redirect_uris: [redirect_uri], client_name: 'Application de test' })
  if (!client.client_id) throw new Error('Inscription refusée')
  const query = { client_id: client.client_id, response_type: 'code', redirect_uri, code_challenge: s256('v'.repeat(43)), code_challenge_method: 'S256', scope }
  const html = renderToStaticMarkup(await page({ searchParams: Promise.resolve(query) }))
  const fields = Object.fromEntries([...html.matchAll(/<input type="hidden" name="([^"]+)" value="([^"]*)"/g)].map(([, k, v]) => [k, v]))
  const submit = (profile: string, extra?: Record<string, string>) => POST(new Request(cfg.issuer + '/api/oauth/autoriser', {
    method: 'POST', headers: { origin: cfg.issuer }, body: new URLSearchParams({ ...fields, profile, decision: 'allow', ...extra }),
  }))
  return { html, submit }
}

describe('consentement OAuth et formulaire signé', () => {
  beforeEach(() => { fixture.user.role = 'admin'; fixture.user.collection = 'users' })

  it('refuse la session d’un membre public même avec le même identifiant et un rôle fourni', async () => {
    const { submit } = await render()
    fixture.user.collection = 'members'
    expect((await submit('mcp:full')).status).toBe(401)
    expect((await submit('mcp:dev')).status).toBe(401)
  })

  it('propose la lecture par défaut et signe seulement le choix transmis', async () => {
    const { html, submit } = await render()
    expect(html.includes('Pilotage complet')).toBe(true)
    const radios = html.match(/<input type="radio"[^>]+>/g) ?? []
    expect(radios).toHaveLength(5)
    expect(radios.filter((r) => r.includes('checked'))).toEqual([expect.stringContaining('mcp:read')])
    const response = await submit('mcp:dev')
    expect(response.status).toBe(200)
    const code = (await response.text()).match(/[?&]code=([^&"]+)/)?.[1]
    expect(verify(cfg, 'code', code)?.scope).toBe('mcp:dev')
  })

  it('refuse un profil inventé, une modification du plafond ou une rétrogradation entre affichage et validation', async () => {
    const read = await render('mcp:read')
    expect((await read.submit('mcp:dev')).status).toBe(403)
    expect((await read.submit('mcp:full', { scope: 'mcp' })).status).toBe(403)
    const { submit } = await render()
    expect((await submit('mcp')).status).toBe(403)
    fixture.user.role = 'editor'
    expect((await submit('mcp:full')).status).toBe(403)
    expect((await submit('mcp:dev')).status).toBe(403)
    const editor = await render()
    expect(editor.html.includes('Pilotage complet')).toBe(false)
    expect(editor.html.includes('Développement')).toBe(false)
    expect((await editor.submit('mcp:draft')).status).toBe(200)
  })
})
