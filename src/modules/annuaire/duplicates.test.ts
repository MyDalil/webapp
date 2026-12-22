import { describe, expect, it } from 'vitest'
import { keptSlug } from './duplicates'

describe('fiche en double mise de côté', () => {
  it('donne la fiche gardée', () => {
    expect(keptSlug('Doublon mis de côté le 2026-12-19 : garde /adresses/tilatou · Wikidata Q117861344 (CC0) — à vérifier par DALIL.')).toBe('tilatou')
    expect(keptSlug('Doublon mis de côté le 2026-12-19 : garde /adresses/el-kantara')).toBe('el-kantara')
  })
  it('ignore toute autre note, et jamais une adresse extérieure', () => {
    expect(keptSlug(null)).toBeNull()
    expect(keptSlug('Wikidata Q1 (CC0)')).toBeNull()
    expect(keptSlug('Wikidata · Doublon mis de côté le 2026-12-19 : garde /adresses/x')).toBeNull()
    expect(keptSlug('Doublon mis de côté le 2026-12-19 : garde /adresses//exemple.com')).toBeNull()
  })
})
