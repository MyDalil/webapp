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

describe('assessQuota : décision seulement', () => {
  it('se tait quand le mois tient dans le gratuit, même à 75 %', () => {
    const out = assessQuota([r({ computeSeconds: 0.75 * FREE_COMPUTE_SECONDS })], null, new Date('2027-01-28T00:00:00Z'))
    expect(out.alertes).toEqual([])
  })

  it('demande une décision quand la coupure est prévue, avec date, coût et lieu', () => {
    const out = assessQuota([r({ computeSeconds: 0.4 * FREE_COMPUTE_SECONDS })], null, new Date('2027-01-10T00:00:00Z'))
    expect(out.bases[0].prevuPct).toBeGreaterThanOrEqual(100)
    expect(out.alertes[0]).toMatch(/^Décision à prendre/)
    expect(out.alertes[0]).toMatch(/vers le \d+ janvier/)
    expect(out.alertes[0]).toMatch(/\$/)
    expect(out.alertes[0]).toMatch(/Billing/)
  })

  it('ne répète pas la même décision le lendemain', () => {
    const a = assessQuota([r({ computeSeconds: 0.4 * FREE_COMPUTE_SECONDS })], null, new Date('2027-01-10T00:00:00Z'))
    const b = assessQuota([r({ computeSeconds: 0.45 * FREE_COMPUTE_SECONDS })], a, new Date('2027-01-11T00:00:00Z'))
    expect(b.alertes).toEqual([])
  })

  it('prévient une seconde fois si la base est réellement coupée', () => {
    const a = assessQuota([r({ computeSeconds: 0.8 * FREE_COMPUTE_SECONDS })], null, new Date('2027-01-20T00:00:00Z'))
    const b = assessQuota([r({ computeSeconds: 1.0 * FREE_COMPUTE_SECONDS })], a, new Date('2027-01-25T00:00:00Z'))
    expect(b.alertes[0]).toMatch(/coupée par Neon/)
  })

  it('compte aussi le transfert (5 Go)', () => {
    const out = assessQuota([r({ transferBytes: 4.6e9 })], null, new Date('2027-01-20T00:00:00Z'))
    expect(out.alertes[0]).toMatch(/transfert de données/)
  })

  it('repart à zéro le mois suivant', () => {
    const dec = assessQuota([r({ computeSeconds: 1.0 * FREE_COMPUTE_SECONDS, periodStart: '2026-12-01T00:00:00Z', periodEnd: '2027-01-01T00:00:00Z' })], null, new Date('2026-12-30T00:00:00Z'))
    const jan = assessQuota([r({ computeSeconds: 0.5 * FREE_COMPUTE_SECONDS })], dec, new Date('2027-01-12T00:00:00Z'))
    expect(jan.alertes).toHaveLength(1)
  })
})
