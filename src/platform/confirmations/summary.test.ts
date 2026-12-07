import { describe, expect, it } from 'vitest'
import { inputSummary } from './summary'

describe('résumé d’une demande à confirmer', () => {
  it('lisible, sans « confirmer », borné', () => {
    expect(inputSummary({ email: 'k@x.fr', nom: 'Karim', role: 'editor', confirmer: true, vide: '' })).toBe('email : k@x.fr · nom : Karim · role : editor')
    expect(inputSummary({ texte: 'a'.repeat(300) }).length).toBe(200)
  })
})
