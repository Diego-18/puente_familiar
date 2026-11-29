import type { WithdrawalStatus } from './withdrawals.types';

/** `APPROVED ≠ DISBURSED`: solo lo aprobado se desembolsa (007, D4). */
const TRANSITIONS: Record<WithdrawalStatus, readonly WithdrawalStatus[]> = {
  pending: ['approved', 'rejected', 'cancelled'],
  approved: ['disbursed'],
  rejected: [],
  cancelled: [],
  disbursed: [],
};

export const canTransition = (from: WithdrawalStatus, to: WithdrawalStatus): boolean =>
  TRANSITIONS[from].includes(to);
