/** Montos en centavos (002, D4). Mismo máximo que admite la API. */
export const MAX_AMOUNT_MINOR = 999_999_999_999

const formatter = (currency: string, locale?: string) =>
  new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    // El código evita confundir los «$» de USD, COP, ARS y MXN.
    currencyDisplay: 'code',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })

export const formatMoney = (minor: number, currency: string, locale?: string): string =>
  formatter(currency, locale).format(minor / 100)

/** El mismo monto en piezas, para dar más peso a la parte entera (004, FR-001). */
export function moneyParts(minor: number, currency: string, locale?: string) {
  const parts = formatter(currency, locale).formatToParts(minor / 100)
  const join = (...types: Intl.NumberFormatPartTypes[]) =>
    parts.filter((part) => types.includes(part.type)).map((part) => part.value).join('')
  return {
    code: join('currency'),
    integer: join('minusSign', 'integer', 'group'),
    fraction: join('decimal', 'fraction'),
  }
}

/**
 * Lee lo que escribe la persona sin coma flotante. Un separador de miles es
 * ambiguo (`1.000`), así que se rechaza en lugar de adivinar.
 */
export function parseAmount(text: string): number | null {
  const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(text.trim())
  if (!match) return null
  const minor = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
  return minor > 0 && minor <= MAX_AMOUNT_MINOR ? minor : null
}
