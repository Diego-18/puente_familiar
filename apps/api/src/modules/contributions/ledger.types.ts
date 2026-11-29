import type { Currency } from '../exchange-rates/exchange-rates.types';

/** Línea del libro mayor. */
export interface LedgerEntry {
  id: string;
  fundId: string;
  direction: 'CREDIT' | 'DEBIT';
  amountMinor: number;
  currency: Currency;
  usdAmountMinor: number;
  /** Unidades de `currency` por USD; nula si la línea ya está en USD. */
  rateApplied: string | null;
  rateAsOf: string | null;
  source: 'SIMULATED';
  referenceType: 'contribution' | 'reversal' | 'withdrawal';
  /**
   * El aporte o el retiro que originó la línea. Un aporte y su anulación comparten
   * este identificador.
   */
  referenceId: string;
  actorUserId: string;
  idempotencyKey: string | null;
  note: string | null;
  createdAt: string;
}

export interface ContributionLines {
  entry: LedgerEntry;
  reversal: LedgerEntry | null;
}
