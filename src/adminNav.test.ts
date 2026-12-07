import { describe, expect, it } from 'vitest'
import { ADMIN_NAV } from './adminNav'

describe('menu de /admin rangé par catégories', () => {
  it('chaque collection et chaque réglage global figure une fois, dans la catégorie prévue, dans l’ordre', async () => {
    const config = await (await import('./payload.config')).default
    const listed = ADMIN_NAV.flatMap((s) => s.slugs)
    expect(new Set(listed).size).toBe(listed.length)
    const entities = [...config.collections, ...config.globals].filter((c) => !c.slug.startsWith('payload-'))
    expect(entities.map((c) => c.slug).filter((s) => !listed.includes(s))).toEqual([])
    expect(listed.filter((s) => !entities.some((c) => c.slug === s))).toEqual([])
    for (const s of ADMIN_NAV) for (const slug of s.slugs) expect(entities.find((c) => c.slug === slug)?.admin?.group, slug).toBe(s.group)
    // Ordre des catégories du menu = ordre de la carte (Payload les affiche dans l’ordre de rencontre des collections).
    const seen: string[] = []
    for (const c of config.collections) if (typeof c.admin?.group === 'string' && !seen.includes(c.admin.group)) seen.push(c.admin.group)
    expect(seen).toEqual(ADMIN_NAV.map((s) => s.group).filter((g) => seen.includes(g)))
    expect(config.admin.components?.actions).toContain('@/platform/shell/admin/RechercheAdmin#RechercheAdmin')
  }, 60_000)
})
