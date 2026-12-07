import { describe, expect, it } from 'vitest'
import { TEST_MAX, testAddresses } from './testAddresses'

describe('adresses de test de newsletter', () => {
  it('toute adresse valide, séparateurs libres, minuscules, sans doublon', () => {
    expect(testAddresses(' A@gmail.com, b@outlook.fr;\na@gmail.com  test-x@srv1.mail-tester.com ')).toEqual({ ok: true, list: ['a@gmail.com', 'b@outlook.fr', 'test-x@srv1.mail-tester.com'] })
    expect(testAddresses('')).toEqual({ ok: true, list: [] })
  })
  it('refuse une adresse invalide et plus de 5 adresses', () => {
    expect(testAddresses('a@gmail.com, pas-une-adresse').ok).toBe(false)
    expect(testAddresses(Array.from({ length: TEST_MAX + 1 }, (_, i) => `u${i}@x.fr`).join(',')).ok).toBe(false)
  })
})
