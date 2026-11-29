import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { CURRENCIES, RATE_DECIMALS, type Currency } from './exchange-rates.types';

export const RATES_SOURCE = Symbol('RATES_SOURCE');

const SOURCE_URL = 'https://open.er-api.com/v6/latest/USD';
const TIMEOUT_MS = 5_000;
/** `numeric(18,8)` admite diez dígitos enteros. */
const RATE_LIMIT_EXCLUSIVE = 1e10;

export interface SourceRates {
  rates: Record<Currency, string>;
  sourceUpdatedAt: string;
}

export interface RatesSource {
  fetchLatest(): Promise<SourceRates>;
}

export class RateSourceError extends Error {
  override readonly name = 'RateSourceError';

  constructor(
    message: string,
    readonly rateLimited = false,
  ) {
    super(message);
  }
}

const rate = z
  .number()
  .transform((value) => value.toFixed(RATE_DECIMALS))
  .refine((value) => Number(value) > 0 && Number(value) < RATE_LIMIT_EXCLUSIVE);

const responseSchema = z.object({
  result: z.literal('success'),
  base_code: z.literal('USD'),
  time_last_update_utc: z.string().refine((value) => !Number.isNaN(Date.parse(value))),
  rates: z.object(
    Object.fromEntries(CURRENCIES.map((currency) => [currency, rate])) as Record<
      Currency,
      typeof rate
    >,
  ),
});

/** Fuente pública sin clave. Una respuesta incompleta se rechaza entera (R1). */
@Injectable()
export class OpenErApiClient implements RatesSource {
  async fetchLatest(): Promise<SourceRates> {
    const parsed = responseSchema.safeParse(await this.request());
    if (!parsed.success) throw new RateSourceError('La fuente devolvió una respuesta no válida');

    return {
      rates: parsed.data.rates as Record<Currency, string>,
      sourceUpdatedAt: new Date(parsed.data.time_last_update_utc).toISOString(),
    };
  }

  private async request(): Promise<unknown> {
    try {
      const response = await fetch(SOURCE_URL, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!response.ok) {
        throw new RateSourceError(
          `La fuente respondió ${response.status}`,
          response.status === 429,
        );
      }
      return await response.json();
    } catch (error) {
      if (error instanceof RateSourceError) throw error;
      const reason = error instanceof Error ? error.message : String(error);
      throw new RateSourceError(`No se pudo consultar la fuente: ${reason}`);
    }
  }
}
