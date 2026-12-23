import { describe, expect, it } from 'vitest'
import { TICKET_MS, newTicket, validTicket } from './voixTicket'

describe('laissez-passer de la dictée', () => {
  const t = newTicket('secret', 'ip:a', 1000)
  it('valable pour ce visiteur, un court moment', () => {
    expect(validTicket('secret', 'ip:a', t, 1000 + TICKET_MS - 1)).toBe(true)
    expect(validTicket('secret', 'ip:a', t, 1000 + TICKET_MS)).toBe(false)
  })
  it('refuse un autre visiteur, un autre secret, un jeton modifié ou absent', () => {
    expect(validTicket('secret', 'ip:b', t, 2000)).toBe(false)
    expect(validTicket('autre', 'ip:a', t, 2000)).toBe(false)
    expect(validTicket('', 'ip:a', t, 2000)).toBe(false)
    expect(validTicket('secret', 'ip:a', `${1000 + TICKET_MS - 5}.${t.split('.')[1]}`, 2000)).toBe(false)
    expect(validTicket('secret', 'ip:a', `${9e15}.x`, 2000)).toBe(false)
    expect(validTicket('secret', 'ip:a', null, 2000)).toBe(false)
  })
})
