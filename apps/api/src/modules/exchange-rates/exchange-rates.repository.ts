import type { ExchangeRate } from './exchange-rates.types';

export const EXCHANGE_RATE_REPOSITORY = Symbol('EXCHANGE_RATE_REPOSITORY');

export interface ExchangeRatesRepository {
  /** La captura más reciente de cada moneda que tenga alguna. */
  findLatest(): Promise<ExchangeRate[]>;
  /** Conserva el historial; ignora las tasas ya guardadas con la misma fecha de origen. */
  saveCapture(rates: ExchangeRate[]): Promise<void>;
}
