import { readFileSync } from 'fs'
import { describe, expect, it, vi } from 'vitest'

// Charge la configuration Payload sans base : buildConfig ne se connecte pas, il valide et assemble seulement.
async function load(plugins: string | undefined) {
  vi.resetModules()
  if (plugins === undefined) delete process.env.DALIL_PLUGINS
  else process.env.DALIL_PLUGINS = plugins
  return (await import('./payload.config')).default
}

describe('payload.config', () => {
  it('enregistre les collections ; équipe IA et cockpit supprimés (5 déc. 2026)', async () => {
    const config = await load(undefined)
    const slugs = config.collections.map((c) => c.slug)
    for (const s of ['translations', 'sponsorships', 'faqs', 'moments', 'depenses', 'demandes-dev']) expect(slugs).toContain(s)
    for (const s of ['agents', 'agent-tasks', 'agent-messages', 'agent-notifications']) expect(slugs).not.toContain(s)
    const users = config.collections.find((c) => c.slug === 'users')!
    expect(users.fields.some((f) => 'name' in f && f.name === 'whatsappPhone')).toBe(true)
    const views = config.admin.components?.views ?? {}
    expect(views.importCsv).toMatchObject({ path: '/import', Component: '@/platform/ops/admin/ImportCsv#ImportCsv' })
    expect(Object.keys(views).filter((k) => k.startsWith('cockpit'))).toEqual([])
    expect(views.dashboard).toBeUndefined()
    expect(config.admin.components?.Nav).toBeUndefined()
    expect(config.admin.components?.graphics?.Logo).toBe('@/modules/pilotage/admin/Brand#DalilLogo')
    expect(config.admin.components?.beforeDashboard).toContain('@/platform/shell/admin/BarreConversation#BarreConversation')
  }, 60_000)

  it('migrations appliquées au build seulement (pas de prodMigrations au démarrage)', () => {
    const source = readFileSync(new URL('./payload.config.ts', import.meta.url), 'utf8')
    expect(source).not.toMatch(/prodMigrations\s*:/)
  })
})
