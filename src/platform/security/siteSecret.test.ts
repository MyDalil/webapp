import { execSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'

/** Seuls ces fichiers lisent la variable : la configuration, et trois replis qui refusent déjà une valeur vide. */
const ALLOWED = ['src/payload.config.ts', 'src/platform/backup/core.ts', 'src/platform/oauth/server.ts', 'src/platform/telegram/callback.ts']

describe('secret du site', () => {
  it('aucun code ne lit PAYLOAD_SECRET directement : tout passe par siteSecret()', () => {
    const files = execSync("git grep -lE 'env\\.PAYLOAD_SECRET' -- 'src/*.ts' 'src/*.tsx'", { encoding: 'utf8' }).trim().split('\n')
    expect(files.filter((f) => !f.endsWith('.test.ts') && f !== 'src/platform/security/siteSecret.ts' && !ALLOWED.includes(f))).toEqual([])
  })
})
