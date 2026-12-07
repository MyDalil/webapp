import { describe, expect, it } from 'vitest'
import { demotionBlock, evictionBlock } from './team'

describe('comptes de l’équipe : garde-fous', () => {
  it('retrait : ni soi-même, ni le dernier administrateur', () => {
    expect(evictionBlock({ id: 1, role: 'patron' }, 1, 2)).toMatch(/propre compte/)
    expect(evictionBlock({ id: 2, role: 'admin' }, 1, 1)).toMatch(/dernier/)
    expect(evictionBlock({ id: 2, role: 'admin' }, 1, 2)).toBeNull()
    expect(evictionBlock({ id: 3, role: 'editor' }, 1, 1)).toBeNull()
  })
  it('changement de rôle : le dernier administrateur garde son rôle', () => {
    expect(demotionBlock({ id: 2, role: 'patron' }, 'editor', 1)).toMatch(/dernier/)
    expect(demotionBlock({ id: 2, role: 'patron' }, 'admin', 1)).toBeNull()
    expect(demotionBlock({ id: 2, role: 'patron' }, 'editor', 2)).toBeNull()
  })
})
