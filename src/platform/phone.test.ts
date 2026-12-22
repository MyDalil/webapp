import { describe, expect, it } from 'vitest'
import { dialNumber, shortNumber } from './phone'

describe('numéros de téléphone', () => {
  it('numéros d’urgence : jamais d’indicatif', () => {
    expect(shortNumber('+213 17')).toBe('17')
    expect(shortNumber('+213 1055')).toBe('1055')
    expect(shortNumber('+213 1023')).toBe('1023')
    expect(shortNumber('14')).toBe('14')
    expect(shortNumber('+213 21 69 15 15')).toBe('+213 21 69 15 15')
    expect(dialNumber('+213 17')).toBe('17')
    expect(dialNumber('1021')).toBe('1021')
  })
  it.each([
    ['+21321383370', '+21321383370'],
    ['+213 (0)21 37-58-99 Fax +213 (0)21 36-50-11', '+21321375899'],
    ['(+213) 021 91 77 43/ (+213) 021 91 77 87', '+21321917743'],
    ['0549484177 / 0781534557', '0549484177'],
    ['00213550277654', '+213550277654'],
    ['(00213)0661592158', '+213661592158'],
    ['+213662897929 +21327904211', '+213662897929'],
    ['0557 003 740*021 38 41 27', '0557003740'],
    ['0772773030 - 0790639680', '0772773030'],
    ['06-66-52-01-04 --- 06-67-84-26-06', '0666520104'],
    ['213 (0) 29 88 70 09', '+21329887009'],
    ['+213 21 73 78 20/21', '+21321737820'],
    ['021 67 77 89', '021677789'],
  ])('%s → %s', (raw, dial) => expect(dialNumber(raw)).toBe(dial))
  it('rien d’appelable', () => {
    expect(dialNumber(null)).toBeNull()
    expect(dialNumber('—')).toBeNull()
  })
})
