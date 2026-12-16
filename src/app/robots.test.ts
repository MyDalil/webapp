import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/modules/recherche', () => ({ ROBOTS_DISALLOW: ['/admin', '/api/', '/mon-compte', '/en/mon-compte'] }))

const load = async (env?: string) => {
  vi.resetModules()
  vi.stubEnv('VERCEL_ENV', env ?? '')
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', '')
  return (await import('./robots')).default()
}

afterEach(() => vi.unstubAllEnvs())

describe('robots.txt', () => {
  it('tout est bloqué hors production', async () => {
    expect(await load('preview')).toEqual({ rules: { userAgent: '*', disallow: '/' } })
    expect(await load()).toEqual({ rules: { userAgent: '*', disallow: '/' } })
  })

  it('en production avant le lancement : Google libre, Bing ralenti, robots IA et aspirateurs bloqués, plan du site', async () => {
    const r = await load('production')
    const rules = Array.isArray(r.rules) ? r.rules : [r.rules]
    const all = rules.find((x) => x.userAgent === '*')!
    const blocked = rules.find((x) => Array.isArray(x.userAgent) && x.userAgent.includes('Bytespider'))!
    expect(blocked.disallow).toBe('/')
    for (const bot of ['OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User']) expect(blocked.userAgent).toContain(bot)
    const bing = rules.find((x) => x.userAgent === 'Bingbot')!
    expect(bing.crawlDelay).toBe(10)
    expect(bing.disallow).toEqual(all.disallow)
    expect(all.allow).toBe('/')
    expect(all.disallow).toContain('/admin')
    expect(r.sitemap).toBe('https://www.mydalil.com/sitemap.xml')
  })
})
