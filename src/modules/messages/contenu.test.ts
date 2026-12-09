import { describe, expect, it } from 'vitest'
import { lireContenu, lireReponses } from './contenu'

describe('lireContenu', () => {
  it('email reçu : texte avec ses retours à la ligne, en-tête lisible, données techniques masquées', () => {
    const c = lireContenu({
      from: 'Institut <a@example.com>',
      to: ['salam@mydalil.com'],
      receivedAt: '2026-12-09T18:00:00.000Z',
      text: 'Bonjour,\n\nNous souhaitons signaler.',
      attachments: [{ filename: 'plan.pdf', size: 2048, type: 'application/pdf' }],
      resendId: 'abc',
    })
    expect(c.texte).toBe('Bonjour,\n\nNous souhaitons signaler.')
    expect(c.lignes.map((l) => l.label)).toEqual(['De', 'À', 'Reçu le', 'Pièces jointes'])
    expect(c.lignes[1].value).toBe('salam@mydalil.com')
    expect(c.lignes[2].value).toContain('2026')
    expect(c.lignes[3].value).toBe('plan.pdf (2 Ko)')
    expect(JSON.stringify(c)).not.toContain('abc')
  })

  it('contribution : chaque champ devient une ligne, les vides disparaissent', () => {
    const c = lireContenu({ businessName: 'Café', wilaya: 'Annaba', phone: '', open: true })
    expect(c.texte).toBeNull()
    expect(c.lignes).toEqual([
      { label: 'Business name', value: 'Café' },
      { label: 'Wilaya', value: 'Annaba' },
      { label: 'Open', value: 'Oui' },
    ])
  })

  it('vide ou texte seul', () => {
    expect(lireContenu(null)).toEqual({ lignes: [], texte: null })
    expect(lireContenu('note')).toEqual({ lignes: [], texte: 'note' })
  })
})

describe('lireReponses', () => {
  it('fil des réponses : auteur, texte, état d’envoi ; entrées vides ignorées', () => {
    const r = lireReponses([
      { at: '2026-12-09T19:00:00.000Z', by: 'Rad', text: 'Merci', delivered: true },
      { at: '2026-12-09T19:05:00.000Z', by: '', text: 'Relance', delivered: false },
      { text: '' },
    ])
    expect(r).toHaveLength(2)
    expect(r[0]).toMatchObject({ auteur: 'Rad', texte: 'Merci', envoyee: true })
    expect(r[1]).toMatchObject({ auteur: 'Équipe', envoyee: false })
    expect(lireReponses(null)).toEqual([])
  })
})
