import { describe, expect, it } from 'vitest'
import { ADMIN_NAV } from '@/adminNav'
import { GROUP_PICTOS, PICTOS, TOOL_PICTOS, maskUrl, pictoCss } from './pictos'
import { A_RELIRE, CASES } from './accueil'

describe('pictogrammes de /admin', () => {
  it('chaque écran et chaque catégorie du menu a son dessin', () => {
    for (const { group, slugs } of ADMIN_NAV) {
      expect(GROUP_PICTOS[group], group).toBeTruthy()
      for (const s of slugs) expect(PICTOS[s], s).toBeTruthy()
    }
  })
  it('chaque case de l’accueil a son dessin', () => {
    for (const t of [...A_RELIRE, ...CASES]) expect(PICTOS[t.key] ?? TOOL_PICTOS[t.key], t.key).toBeTruthy()
  })
  it('masque SVG encodé, trait fin, sans guillemet nu', () => {
    const u = maskUrl(PICTOS.places)
    expect(u.startsWith('url("data:image/svg+xml,')).toBe(true)
    expect(decodeURIComponent(u)).toContain('stroke-width="1.5"')
    expect(u.slice(5, -2)).not.toContain('"')
  })
  it('feuille complète : écrans, catégories et outils', () => {
    const css = pictoCss()
    expect(css).toContain('#nav-places::before')
    expect(css).toContain('[id="nav-group-Membres et messages"]')
    expect(css).toContain('[data-picto="validation"]::before')
  })
})
