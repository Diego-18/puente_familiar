/** Montos en centavos (002, D4). Mismo máximo que admite la API. */
export const MAX_AMOUNT_MINOR = 999_999_999_999

export function formatMoney(minor: number, currency: string, locale?: string): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    // El código evita confundir los «$» de USD, COP, ARS y MXN.
    currencyDisplay: 'code',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(minor / 100)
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
