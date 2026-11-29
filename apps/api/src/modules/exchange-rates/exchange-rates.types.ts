export const CURRENCIES = ['USD', 'EUR', 'COP', 'ARS', 'MXN', 'BRL'] as const;

export type Currency = (typeof CURRENCIES)[number];

export const RATE_DECIMALS = 8;

export interface ExchangeRate {
  quote: Currency;
  /** Unidades de `quote` por cada USD, como cadena decimal: nunca `float` (R4). */
  rate: string;
  sourceUpdatedAt: string;
  fetchedAt: string;
}
