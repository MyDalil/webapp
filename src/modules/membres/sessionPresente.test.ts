import { describe, expect, it } from 'vitest'
import { sessionPresente } from './sessionPresente'

const h = (x: Record<string, string>) => new Headers(x)
describe('session présente', () => {
  it('visiteur sans compte : la base n’est pas interrogée', () => {
    expect(sessionPresente(h({}))).toBe(false)
    expect(sessionPresente(h({ cookie: 'dalil_m=1; theme=dark' }))).toBe(false)
    expect(sessionPresente(h({ cookie: 'payload-token=' }))).toBe(false)
    expect(sessionPresente(h({ cookie: 'x-payload-token=abc' }))).toBe(false)
  })
  it('membre, équipe ou clé : vérification normale', () => {
    expect(sessionPresente(h({ cookie: 'theme=dark; payload-token=abc.def' }))).toBe(true)
    expect(sessionPresente(h({ cookie: 'payload-token=abc' }))).toBe(true)
    expect(sessionPresente(h({ authorization: 'JWT abc' }))).toBe(true)
  })
})
