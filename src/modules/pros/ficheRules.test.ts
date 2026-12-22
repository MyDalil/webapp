import { describe, expect, it } from 'vitest'
import { completion, imageSize, isLeadState, photoQuotaFor, sectionDone, todosOf } from './ficheRules'

describe('espace pro : à ne pas oublier', () => {
  it('calcule les points depuis les vrais champs, ce qui reste d’abord', () => {
    const t = todosOf('sante', { bio: 'x', weekly: [{}], minNoticeHours: 2, horizonDays: 60, cancelNoticeHours: 24 })
    expect(t).toHaveLength(17)
    expect(t[0].done).toBe(false)
    expect(t.filter((x) => x.done).map((x) => x.key).sort()).toEqual(['delais', 'horaires', 'pres'])
    expect(completion(t)).toBe(18)
    expect(sectionDone(t, 'horaires')).toBe(true)
    expect(sectionDone(t, 'cab')).toBe(false)
  })
  it('établissement : couverture puis autres photos', () => {
    const t = todosOf('lieu', { photos: [1] })
    expect(t.find((x) => x.key === 'cover')?.done).toBe(true)
    expect(t.find((x) => x.key === 'photos')?.done).toBe(false)
  })
  it('quota de photos', () => {
    expect(photoQuotaFor('gratuit', null)).toBe(1)
    expect(photoQuotaFor('gratuit', { gratuit: 3 })).toBe(3)
    expect(photoQuotaFor('pro', { pro: null })).toBe(20)
    expect(photoQuotaFor('premium', { premium: 8 })).toBe(8)
  })
  it('dimensions PNG et JPEG', () => {
    const png = Buffer.alloc(32)
    png.set([0x89, 0x50, 0x4e, 0x47], 0)
    png.writeUInt32BE(720, 16)
    png.writeUInt32BE(480, 20)
    expect(imageSize(png)).toEqual({ width: 720, height: 480, type: 'image/png' })
    const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0, 0, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x01, 0x00, 0x02, 0x00, 0x03])
    expect(imageSize(jpg)).toEqual({ width: 512, height: 256, type: 'image/jpeg' })
    expect(imageSize(Buffer.from('nope'))).toBeNull()
  })
})

describe('demandes reçues par un établissement', () => {
  it('trois états réglables par le propriétaire ; « Indésirable » reste à l’équipe', () => {
    for (const s of ['nouveau', 'transmis', 'traite']) expect(isLeadState(s)).toBe(true)
    expect(isLeadState('spam')).toBe(false)
    expect(isLeadState('')).toBe(false)
  })
})
