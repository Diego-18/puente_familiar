import type { Currency } from '../exchange-rates/exchange-rates.types';

export const WITHDRAWAL_STATUSES = [
  'pending',
  'approved',
  'rejected',
  'cancelled',
  'disbursed',
] as const;
export type WithdrawalStatus = (typeof WITHDRAWAL_STATUSES)[number];

/** Estados a los que se llega editando la solicitud; `disbursed` tiene su propio recurso. */
export const WITHDRAWAL_DECISIONS = ['approved', 'rejected', 'cancelled'] as const;
export type WithdrawalDecision = (typeof WITHDRAWAL_DECISIONS)[number];

/** Estados cuyo monto sigue reservado contra el saldo contable (007, D2). */
export const RESERVING_STATUSES: readonly WithdrawalStatus[] = ['pending', 'approved'];

export const REJECTION_REASON_MIN = 3;
export const REJECTION_REASON_MAX = 280;

export interface Withdrawal {
  id: string;
  fundId: string;
  beneficiaryId: string;
  usdAmountMinor: number;
  deliveryCurrency: Currency;
  /** Monto, tasa y fecha quedan fijos al aprobar (D1). */
  deliveryAmountMinor: number | null;
  rateApplied: string | null;
  rateAsOf: string | null;
  status: WithdrawalStatus;
  rejectionReason: string | null;
  /** `true` desde el desembolso: no hubo transferencia. */
  simulated: boolean;
  idempotencyKey: string;
  createdAt: string;
  approvedAt: string | null;
  disbursedAt: string | null;
  decidedBy: string | null;
}
