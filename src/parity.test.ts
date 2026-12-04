import { readdirSync, readFileSync, statSync } from 'fs'
import path from 'path'
import { describe, expect, it } from 'vitest'
import { PARITY } from './parity'

/** Noms d'actions déclarés dans le code (objets ActionDef : `name: 'xxx'` suivi d'un `title`). */
function actionNames(): Set<string> {
  const out = new Set<string>()
  const walk = (dir: string) => {
    for (const f of readdirSync(dir)) {
      const p = path.join(dir, f)
      if (statSync(p).isDirectory()) walk(p)
      else if (/\.tsx?$/.test(f) && !f.endsWith('.test.ts')) for (const m of readFileSync(p, 'utf8').matchAll(/name: '([a-z_]+)',\s*\n?\s*title:/g)) out.add(m[1])
    }
  }
  walk(path.join(__dirname, 'modules'))
  walk(path.join(__dirname, 'platform'))
  return out
}

describe('parité admin ↔ conversation', () => {
  it('chaque collection et chaque réglage global a une décision ; chaque action citée existe', async () => {
    delete process.env.DALIL_PLUGINS
    process.env.DALIL_PLUGINS = 'agents,cockpit,communication'
    const config = await (await import('./payload.config')).default
    const slugs = [...config.collections.map((c) => c.slug), ...config.globals.map((g) => g.slug)]
    const missing = slugs.filter((s) => !(s in PARITY))
    expect(missing, `Collection sans décision de parité (ajoutez des actions ou une exception motivée dans src/parity.ts) : ${missing.join(', ')}`).toEqual([])
    const known = actionNames()
    const unknown = Object.entries(PARITY).flatMap(([s, p]) => ('actions' in p ? p.actions.filter((a) => !known.has(a)).map((a) => `${s}:${a}`) : []))
    expect(unknown).toEqual([])
    for (const [s, p] of Object.entries(PARITY)) {
      if ('exception' in p) expect(p.exception.length, s).toBeGreaterThan(10)
      if ('aCouvrir' in p) expect(p.aCouvrir.length, s).toBeGreaterThan(10)
    }
  }, 60_000)
})
