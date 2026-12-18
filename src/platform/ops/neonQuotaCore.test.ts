import { describe, expect, it } from 'vitest'
import { FREE_COMPUTE_SECONDS, assessQuota, parseWatch, type QuotaReading } from './neonQuotaCore'

const r = (o: Partial<QuotaReading>): QuotaReading => ({ name: 'production', computeSeconds: 0, transferBytes: 0, periodStart: '2027-01-01T00:00:00Z', periodEnd: '2027-02-01T00:00:00Z', ...o })

describe('parseWatch', () => {
  it('lit nom=projet:clé, ignore le reste', () => {
    expect(parseWatch('production=holy-water-1:napi_a; preview=leaf-2:napi_b;bad')).toEqual([
      { name: 'production', projectId: 'holy-water-1', key: 'napi_a' },
      { name: 'preview', projectId: 'leaf-2', key: 'napi_b' },
    ])
    expect(parseWatch(undefined)).toEqual([])
  })
})

describe('assessQuota', () => {
  it('ne dit rien quand tout va bien', () => {
    const out = assessQuota([r({ computeSeconds: 0.2 * FREE_COMPUTE_SECONDS })], null, new Date('2027-01-20T00:00:00Z'))
    expect(out.alertes).toEqual([])
    expect(out.bases[0].palier).toBe(0)
  })

  it('prévient une fois au franchissement de 70 %, pas le lendemain', () => {
    const day = new Date('2027-01-28T00:00:00Z')
    const first = assessQuota([r({ computeSeconds: 0.72 * FREE_COMPUTE_SECONDS })], null, day)
    expect(first.alertes).toHaveLength(1)
    const again = assessQuota([r({ computeSeconds: 0.75 * FREE_COMPUTE_SECONDS })], first, new Date('2027-01-29T00:00:00Z'))
    expect(again.alertes).toEqual([])
  })

  it('prévient quand le rythme mène au-delà du quota avant la fin du mois', () => {
    const out = assessQuota([r({ computeSeconds: 0.4 * FREE_COMPUTE_SECONDS })], null, new Date('2027-01-10T00:00:00Z'))
    expect(out.bases[0].prevuPct).toBeGreaterThanOrEqual(100)
    expect(out.alertes[0]).toMatch(/Launch/)
  })

  it('compte aussi le transfert (5 Go)', () => {
    const out = assessQuota([r({ transferBytes: 4.6e9 })], null, new Date('2027-01-30T00:00:00Z'))
    expect(out.bases[0].transfertPct).toBe(92)
    expect(out.alertes[0]).toMatch(/transfert 92 %/)
  })

  it('repart à zéro le mois suivant', () => {
    const dec = assessQuota([r({ computeSeconds: 0.95 * FREE_COMPUTE_SECONDS, periodStart: '2026-12-01T00:00:00Z', periodEnd: '2027-01-01T00:00:00Z' })], null, new Date('2026-12-30T00:00:00Z'))
    const jan = assessQuota([r({ computeSeconds: 0.71 * FREE_COMPUTE_SECONDS })], dec, new Date('2027-01-30T00:00:00Z'))
    expect(jan.alertes).toHaveLength(1)
  })
})
