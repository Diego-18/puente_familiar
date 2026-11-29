import { describe, expect, it } from 'vitest'
import { formatMoney, parseAmount } from '../money'

/** `Intl` separa la moneda con un espacio duro. */
const plain = (text: string) => text.replace(/\s/g, ' ')

describe('formatMoney (FR-002, NFR-002)', () => {
  it('formatea desde centavos con el código de la moneda', () => {
    expect(plain(formatMoney(30000, 'USD', 'en-US'))).toBe('USD 300.00')
    expect(plain(formatMoney(5, 'USD', 'en-US'))).toBe('USD 0.05')
  })

  it('no pierde precisión en el monto máximo', () => {
    expect(plain(formatMoney(999_999_999_999, 'COP', 'en-US'))).toBe('COP 9,999,999,999.99')
  })
})

describe('parseAmount', () => {
  it.each([
    ['300', 30000],
    [' 300 ', 30000],
    ['300,5', 30050],
    ['300.50', 30050],
    ['0,01', 1],
    ['19.99', 1999],
  ])('lee %s como %d centavos', (text, minor) => {
    expect(parseAmount(text)).toBe(minor)
  })

  it.each(['', '0', '-5', 'abc', '1.000', '1,000.50', '1.234', '10000000000'])(
    'rechaza "%s" en lugar de adivinar',
    (text) => {
      expect(parseAmount(text)).toBeNull()
    },
  )
})
