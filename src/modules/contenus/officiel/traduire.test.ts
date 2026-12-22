import { describe, expect, it } from 'vitest'
import type { Procedure } from '@/payload-types'
import data from './data/traductions.json'
import { procedureIn } from './traduire'

const chiffres = (s: string) => (s.replace(/(?<=\d)[\s,.](?=\d{3}(?!\d))/g, '').match(/\d{4,}/g) ?? []).sort()

describe('démarches en anglais et en arabe', () => {
  it('traduit titre, étapes et pièces ; un texte inconnu reste en français', () => {
    const p = { id: 1, title: 'Demander un acte de mariage en ligne', cost: 'Gratuit.', steps: [{ text: 'Payer les droits.' }, { text: 'Texte modifié.' }], documents: [{ text: 'Passeport.' }] } as unknown as Procedure
    const en = procedureIn(p, 'en')
    expect([en.title, en.cost, en.steps?.map((s) => s.text), en.documents?.[0].text]).toEqual(['Request a marriage certificate online', 'Free.', ['Pay the fees.', 'Texte modifié.'], 'Passport.'])
    expect(procedureIn(p, 'fr')).toBe(p)
    expect(procedureIn(null, 'ar')).toBeNull()
  })

  it('garde les montants et les années du texte officiel', () => {
    const faux = Object.entries(data as unknown as Record<string, [string, string]>).filter(([fr, t]) => t.some((x) => !x.trim() || chiffres(x).join() !== chiffres(fr).join()))
    expect(faux).toEqual([])
  })
})
