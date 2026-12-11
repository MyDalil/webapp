import { describe, expect, it } from 'vitest'
import { attendanceOf, attendanceOpen, isAttendance } from './attendance'

const now = Date.parse('2026-12-11T12:00:00Z')

describe('présence au rendez-vous', () => {
  it('seulement un rendez-vous passé et non annulé', () => {
    expect(attendanceOpen({ status: 'confirmed', end: '2026-12-11T11:00:00Z' }, now)).toBe(true)
    expect(attendanceOpen({ status: 'no_show', end: '2026-12-10T11:00:00Z' }, now)).toBe(true)
    expect(attendanceOpen({ status: 'completed', end: '2026-12-10T11:00:00Z' }, now)).toBe(true)
    expect(attendanceOpen({ status: 'confirmed', end: '2026-12-11T13:00:00Z' }, now)).toBe(false)
    expect(attendanceOpen({ status: 'cancelled', end: '2026-12-10T11:00:00Z' }, now)).toBe(false)
  })
  it('deux valeurs seulement', () => {
    expect(isAttendance('no_show')).toBe(true)
    expect(isAttendance('completed')).toBe(true)
    expect(isAttendance('confirmed')).toBe(false)
    expect(isAttendance('cancelled')).toBe(false)
  })
  it('affichage : non honoré si marqué, sinon honoré', () => {
    expect(attendanceOf('no_show')).toBe('no_show')
    expect(attendanceOf('confirmed')).toBe('completed')
    expect(attendanceOf('completed')).toBe('completed')
  })
})
