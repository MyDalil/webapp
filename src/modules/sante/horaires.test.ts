import { describe, expect, it } from 'vitest'
import { weeklyLines } from './horaires'

const day = (d: string, start = '08:30', end = '17:30') => ({ day: d, start, end })

describe('horaires du cabinet', () => {
  it('regroupe les jours identiques, samedi en premier', () => {
    expect(weeklyLines(['0', '1', '2', '3', '4', '6'].map((d) => day(d)))).toEqual(['sam. – jeu. · 08h30 – 17h30'])
  })
  it('sépare un jour différent et garde la pause', () => {
    expect(weeklyLines([day('6', '09:00', '12:00'), day('0', '14:00', '17:00'), day('0', '08:00', '12:00')])).toEqual(['sam. · 09h00 – 12h00', 'dim. · 08h00 – 12h00, 14h00 – 17h00'])
  })
  it('n’écrit rien sans horaires', () => expect(weeklyLines(null)).toEqual([]))
})
