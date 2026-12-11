import { describe, expect, it } from 'vitest'
import { urbanMapStyle } from './urbanMapStyle'

describe('urban map rendering', () => {
  it('keeps tile sources and attribution without mutating the provider style', () => {
    const input = {
      version: 8,
      sources: { openmaptiles: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
      glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
      sprite: 'https://tiles.openfreemap.org/sprites/ofm',
      layers: [
        { id: 'building', type: 'fill', minzoom: 13, maxzoom: 14 },
        { id: 'building-3d', type: 'fill-extrusion' },
        { id: 'poi_r1', type: 'symbol', filter: ['>=', ['get', 'rank'], 1] },
      ],
    }
    const before = structuredClone(input)
    const result = urbanMapStyle(input)
    expect(input).toEqual(before)
    expect(result.sources).toEqual(input.sources)
    expect(result.glyphs).toEqual(input.glyphs)
    expect(result.sprite).toEqual(input.sprite)
    expect(result.layers.find((l: { id: string }) => l.id === 'building').maxzoom).toBeUndefined()
    expect(result.layers.some((l: { id: string }) => l.id === 'building-3d')).toBe(false)
    // Non-business landmarks, worship places etc. must not disappear.
    expect(result.layers.some((l: { id: string }) => l.id === 'poi_r1')).toBe(true)
  })
})
