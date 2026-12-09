import { describe, expect, it } from 'vitest'
import { hasActivity, semaineText, trend, type Periode, type Semaine, jourText } from './semaineText'

const zero: Periode = { vues: 0, contacts: 0, demandes: 0, partages: 0, membres: 0, abonnes: 0, contributions: 0, candidatures: 0, messages: 0, signalements: 0, rendezVous: 0, annonces: 0, erreurs: 0, erreursNouvelles: 0, iaMicros: 0 }
const semaine = (cette: Partial<Periode>, extra: Partial<Semaine> = {}): Semaine => ({
  du: '2026-11-30T00:00:00Z', au: '2026-12-07T00:00:00Z', cette: { ...zero, ...cette }, precedente: { ...zero, vues: 10 }, fichesVues: [], recherchesSansResultat: [], erreursTop: [], ...extra,
})

describe('rapport de la semaine', () => {
  it('écart avec la semaine d’avant', () => {
    expect(trend(12, 8)).toBe('12 (+4)')
    expect(trend(5, 8)).toBe('5 (−3)')
    expect(trend(5, 5)).toBe('5')
    expect(trend(null, 5)).toBe('à vérifier')
  })

  it('semaine vide : pas d’envoi, une ligne', () => {
    const s = semaine({})
    expect(hasActivity(s)).toBe(false)
    expect(semaineText(s)).toMatch(/aucune activité/)
  })

  it('une lecture en échec ne compte pas comme une activité', () => {
    expect(hasActivity(semaine({ vues: null }))).toBe(false)
  })

  it('recherches sans résultat : listées et transformées en action', () => {
    const s = semaine({ vues: 30 }, { recherchesSansResultat: [{ q: 'pharmacie de garde oran', count: 7 }] })
    expect(hasActivity(s)).toBe(true)
    const txt = semaineText(s)
    expect(txt).toMatch(/30 \(\+20\) vues/)
    expect(txt).toMatch(/« pharmacie de garde oran » \(7 fois\)/)
    expect(txt).toMatch(/À faire : ajouter ce qui manque/)
  })

  it('nouvelles erreurs : renvoie vers le journal', () => {
    expect(semaineText(semaine({ erreurs: 2, erreursNouvelles: 1 }))).toMatch(/Erreurs du site\)/)
  })
})

describe('chiffres du jour', () => {
  const vide = { vues: 0, contacts: 0, demandes: 0, partages: 0, membres: 0, abonnes: 0, contributions: 0, candidatures: 0, messages: 0, signalements: 0, rendezVous: 0, annonces: 0, erreurs: 0, erreursNouvelles: 0, iaMicros: 0 }
  it('journée vide : aucun envoi', () => expect(jourText(vide, '2026-12-08T10:00:00Z')).toBeNull())
  it('une ligne par chose arrivée, accord du pluriel, lecture échouée ignorée', () => {
    const t = jourText({ ...vide, membres: 3, rendezVous: 1, vues: null }, '2026-12-08T10:00:00Z')!
    expect(t).toContain('3 inscriptions')
    expect(t).toContain('1 rendez-vous')
    expect(t).not.toContain('vue')
  })
})
