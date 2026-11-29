import { describe, expect, it } from 'vitest'
import { formatMoney, moneyParts, parseAmount } from '../money'
import { initials } from '../avatar'

describe('moneyParts e initials (004)', () => {
  it('separa moneda, enteros y decimales para destacar el saldo', () => {
    expect(moneyParts(123456, 'USD', 'en-US')).toEqual({ code: 'USD', integer: '1,234', fraction: '.56' })
    expect(moneyParts(5, 'USD', 'es-CO')).toEqual({ code: 'USD', integer: '0', fraction: ',05' })
  })

  it('toma hasta dos iniciales', () => {
    expect(initials('  maría del carmen ')).toBe('MD')
    expect(initials('Ana')).toBe('A')
    expect(initials('')).toBe('?')
  })
})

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
