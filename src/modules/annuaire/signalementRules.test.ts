import { describe, expect, it } from 'vitest'
import { buildBlockMap, digits9, extractValues, hostOf, inferFields, isBlocked, normalizeFor, proposeReply } from './signalementRules'

const MESSAGE = `Je me permets de vous contacter afin de vous signaler une erreur concernant les coordonnées de l’APC de Batna publiées sur votre annuaire MyDalil.
En effet, le numéro de téléphone: 0561 40 95 55 appartient exclusivement à notre établissement commercial Princesse Sabrina Batna, et non à la mairie de Batna.
La direction de Princesse Sabrina Batna
Tél. : 0561 40 95 55
salam@mydalil.com`

describe('signalements : règles pures', () => {
  it('numéros : 0561 40 95 55, +213 56 140 9555 et 213561409555 se valent', () => {
    expect(digits9('0561 40 95 55')).toBe('561409555')
    expect(digits9('+213 56 140 9555')).toBe('561409555')
    expect(digits9('213561409555')).toBe('561409555')
    expect(digits9('12 34')).toBeNull()
  })
  it('sites : hôte sans www ni chemin', () => {
    expect(hostOf('https://princessesabrina.dzbuild.app/')).toBe('princessesabrina.dzbuild.app')
    expect(hostOf('www.exemple.dz/page')).toBe('exemple.dz')
    expect(hostOf('rien')).toBeNull()
  })
  it('message transféré tel quel : le numéro est repéré, les adresses MyDalil ignorées', () => {
    const v = extractValues(MESSAGE)
    expect(v.phones).toEqual(['561409555'])
    expect(v.emails).toEqual([])
    expect(v.hosts).toEqual([])
  })
  it('seuls les champs qui contiennent la valeur signalée sont retenus', () => {
    const place = { phone: '+213 56 140 9555', whatsapp: '0770 00 00 00', website: 'https://princessesabrina.dzbuild.app/', email: 'apc@batna.dz' }
    expect(inferFields(place, { phones: ['561409555'], hosts: [], emails: [] })).toEqual(['phone'])
    expect(inferFields(place, { phones: ['561409555'], hosts: ['princessesabrina.dzbuild.app'], emails: [] })).toEqual(['phone', 'website'])
  })
  it('blocage à l’import : la valeur retirée ne revient pas, une autre valeur passe', () => {
    const m = buildBlockMap([
      { place: 11008, champ: 'phone', ancienneValeur: '+213 56 140 9555' },
      { place: 11008, champ: 'website', ancienneValeur: 'https://princessesabrina.dzbuild.app/' },
      { place: 11008, champ: 'name', ancienneValeur: 'Mairie' },
    ])
    expect(isBlocked(m, 11008, 'phone', '0561409555')).toBe(true)
    expect(isBlocked(m, 11008, 'website', 'http://www.princessesabrina.dzbuild.app')).toBe(true)
    expect(isBlocked(m, 11008, 'phone', '033 80 00 00 00')).toBe(false)
    expect(isBlocked(m, 12, 'phone', '0561409555')).toBe(false)
    expect(isBlocked(m, 11008, 'name', 'Mairie')).toBe(false)
    expect(normalizeFor('email', ' A@B.DZ ')).toBe('a@b.dz')
  })
  it('réponse proposée : gabarit fixe, tirets cadratins, signature MyDalil', () => {
    const r = proposeReply('Mairie de Batna', [{ champ: 'phone', ancienneValeur: '+213 56 140 9555', nouvelleValeur: null }])
    expect(r).toContain('« Mairie de Batna »')
    expect(r).toContain('— Téléphone : +213 56 140 9555')
    expect(r).toContain('L’Équipe MyDalil')
    expect(r).not.toMatch(/ - /)
  })
})
