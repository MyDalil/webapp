import { describe, expect, it } from 'vitest'
import { duplicatesToHide, type DupRow } from './duplicatesGroups'

const row = (id: number, o: Partial<DupRow> = {}): DupRow => ({ id, slug: `x-${id}`, key: 'k', lat: 36.7, lng: 3, rich: 1, ...o })

describe('fiches en double', () => {
  it('garde la plus complète, puis l’adresse lisible, puis la plus ancienne', () => {
    expect(duplicatesToHide([row(1), row(2, { rich: 5 })], 2)[0].keep.id).toBe(2)
    expect(duplicatesToHide([row(1, { slug: 'x-8a30bfc4-22d2-452a-acf4-47684c99889e' }), row(2)], 2)[0].keep.id).toBe(2)
    expect(duplicatesToHide([row(2), row(1)], 2)[0].keep.id).toBe(1)
  })
  it('trois fiches : une seule reste, jamais de chaîne', () => {
    const r = duplicatesToHide([row(1), row(2), row(3)], 2)
    expect(r.map((x) => [x.keep.id, x.drop.id])).toEqual([[1, 2], [1, 3]])
  })
  it('loin ou autre clé (autre catégorie, autre téléphone) : rien', () => {
    expect(duplicatesToHide([row(1), row(2, { lat: 36.8 })], 2)).toEqual([])
    expect(duplicatesToHide([row(1), row(2, { key: 'autre' })], 2)).toEqual([])
  })
})
