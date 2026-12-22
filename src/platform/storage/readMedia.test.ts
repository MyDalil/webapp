import { describe, expect, it } from 'vitest'
import { readMedia } from './Media'

const ask = (o: object) => readMedia(o as Parameters<typeof readMedia>[0])

describe('liste publique des photos', () => {
  it('un visiteur ne voit que les photos contrôlées', () => {
    expect(ask({ req: { payloadAPI: 'REST', user: null } })).toEqual({ moderation: { equals: 'ok' } })
    expect(ask({ req: { payloadAPI: 'REST', user: { collection: 'members' } } })).toEqual({ moderation: { equals: 'ok' } })
  })
  it('le site, le fichier affiché et l’équipe lisent toutes les photos', () => {
    expect(ask({ req: { payloadAPI: 'local', user: null } })).toBe(true)
    expect(ask({ req: { payloadAPI: 'REST', user: null }, isReadingStaticFile: true })).toBe(true)
    expect(ask({ req: { payloadAPI: 'REST', user: { collection: 'users', role: 'editor' } } })).toBe(true)
  })
})
