import { describe, expect, it } from 'vitest'
import { eventOfLastEvent } from './track'

describe('webhook Resend relu chez Resend', () => {
  it('le dernier état relu donne le type d’événement, jamais le corps reçu', () => {
    expect(eventOfLastEvent('delivered')).toBe('email.delivered')
    expect(eventOfLastEvent('bounced')).toBe('email.bounced')
    expect(eventOfLastEvent(null)).toBe('')
  })
})
