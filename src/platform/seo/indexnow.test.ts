import { describe, expect, it } from 'vitest'
import { INDEXNOW_KEY, indexNowUrls } from './indexnow'

describe('IndexNow', () => {
  it('clé de 32 caractères hexadécimaux (format accepté par IndexNow)', () => {
    expect(INDEXNOW_KEY).toMatch(/^[a-f0-9]{32}$/)
  })
  it('une page publique est signalée dans les trois langues', () => {
    const urls = indexNowUrls('/adresses/timgad')
    expect(urls).toHaveLength(3)
    expect(urls.every((u) => u.startsWith('https://'))).toBe(true)
  })
})
