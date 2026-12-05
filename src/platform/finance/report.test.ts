import { describe, expect, it } from 'vitest'
import { countsIn, monthReport, previousMonth, reportText, type Depense } from './report'

const d = (x: Partial<Depense>): Depense => ({ libelle: 'x', montant: 10, devise: 'EUR', date: '2026-11-15', categorie: 'autre', ...x })

describe('rapport financier mensuel', () => {
  it('ponctuelle : son mois seulement ; proposée par l’IA : jamais comptée', () => {
    expect(countsIn(d({}), '2026-11')).toBe(true)
    expect(countsIn(d({}), '2026-12')).toBe(false)
    expect(countsIn(d({ statut: 'proposee' }), '2026-11')).toBe(false)
  })

  it('mensuelle : chaque mois depuis son début, jusqu’à sa fin ; annuelle : le mois anniversaire', () => {
    const m = d({ recurrence: 'mensuelle', date: '2026-10-03', fin: '2026-12-31' })
    expect(['2026-09', '2026-10', '2026-12', '2027-01'].map((x) => countsIn(m, x))).toEqual([false, true, true, false])
    const a = d({ recurrence: 'annuelle', date: '2026-03-10' })
    expect(['2026-03', '2026-04', '2027-03'].map((x) => countsIn(a, x))).toEqual([true, false, true])
  })

  it('totaux par devise, par catégorie, évolution sur un mois', () => {
    const rows = [d({ montant: 20, categorie: 'hebergement', devise: 'USD' }), d({ montant: 5.5, categorie: 'ia', devise: 'USD' }), d({ montant: 12, recurrence: 'mensuelle', date: '2026-01-01' })]
    const r = monthReport(rows, '2026-11')
    expect(r.totaux).toEqual({ USD: 25.5, EUR: 12 })
    expect(r.recurrentes).toBe(1)
    const before = monthReport([d({ montant: 20, devise: 'USD', date: '2026-10-02' })], '2026-10')
    expect(reportText(r, before)).toContain('25,50 USD (+5,50 USD sur un mois)')
    expect(reportText(monthReport([], '2026-11'))).toBe('Dépenses de novembre 2026 : aucune dépense enregistrée.')
  })

  it('mois précédent', () => {
    expect(previousMonth(new Date('2026-12-01T02:00:00Z'))).toBe('2026-11')
    expect(previousMonth(new Date('2027-01-01T02:00:00Z'))).toBe('2026-12')
  })
})
