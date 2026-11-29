import type { Currency } from '../exchange-rates.types';
import type { SourceRates } from '../open-er-api.client';

/** Tasas sintéticas; las pruebas nunca llaman a la fuente real (NFR-002). */
export const sourceRates = (
  overrides: Partial<Record<Currency, string>> = {},
  sourceUpdatedAt = '2026-11-28T00:02:31.000Z',
): SourceRates => ({
  sourceUpdatedAt,
  rates: {
    USD: '1.00000000',
    EUR: '0.80000000',
    COP: '3574.68673700',
    ARS: '1400.00000000',
    MXN: '18.00000000',
    BRL: '5.00000000',
    ...overrides,
  },
});
