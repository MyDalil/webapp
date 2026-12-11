import { describe, expect, it } from 'vitest'
import { cleanProche, HISTORY_MAX, patchEspace, pushHistory, readEspace } from './espace'

describe('espace particulier', () => {
  it('valeurs par défaut sûres', () => {
    const e = readEspace(undefined)
    expect(e.notifs).toEqual({ rdv: true, wait: true, dem: true, msg: true, sante: false, news: false })
    expect(e.prefs).toMatchObject({ look: 'A', geo: false, history: true, hidden: [] })
  })
  it('historique : dédoublonné, en tête, borné', () => {
    let h = pushHistory([], { k: 'search', text: 'Dentiste', href: '/recherche?q=Dentiste' })
    h = pushHistory(h, { k: 'view', text: 'Fiche', href: '/adresses/x' })
    h = pushHistory(h, { k: 'search', text: 'Dentiste', href: '/recherche?q=Dentiste' })
    expect(h.map((x) => x.k)).toEqual(['search', 'view'])
    for (let i = 0; i < 150; i++) h = pushHistory(h, { k: 'view', text: `F${i}`, href: `/adresses/${i}` })
    expect(h).toHaveLength(HISTORY_MAX)
    expect(pushHistory([], { k: 'view', text: 'x', href: 'https://ailleurs' })).toEqual([])
  })
  it('proche : prénom obligatoire, email vérifié', () => {
    expect(cleanProche({}, 'a')).toEqual({ error: 'Prénom obligatoire.' })
    expect(cleanProche({ firstName: 'A', email: 'faux' }, 'a')).toEqual({ error: 'Email invalide.' })
    expect(cleanProche({ firstName: ' Ali ', sex: 'Homme', birthDate: '2010-02-03' }, 'a')).toMatchObject({ firstName: 'Ali', sex: 'Homme', birthDate: '2010-02-03' })
  })
  it('mise à jour partielle', () => {
    const e = patchEspace(readEspace({}), { prefs: { look: 'D', hidden: ['cal', 'x'] }, notifs: { rdv: false, autre: true } })
    expect(e.prefs.look).toBe('D')
    expect(e.prefs.hidden).toEqual(['cal'])
    expect(e.notifs.rdv).toBe(false)
  })
})
