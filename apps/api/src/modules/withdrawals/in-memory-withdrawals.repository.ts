import { randomUUID } from 'node:crypto';
import type { WithdrawalRepository } from './withdrawals.repository';
import { RESERVING_STATUSES, type Withdrawal } from './withdrawals.types';

export class InMemoryWithdrawalRepository implements WithdrawalRepository {
  private rows = new Map<string, Withdrawal>();

  /** Devuelve cómo deshacer lo escrito a partir de ahora. */
  snapshot(): () => void {
    const rows = new Map(this.rows);
    return () => {
      this.rows = rows;
    };
  }

  readonly create: WithdrawalRepository['create'] = async (data) => {
    // La misma restricción única que la tabla.
    if (this.inFund(data.fundId).some((row) => row.idempotencyKey === data.idempotencyKey)) {
      throw new Error('Solicitud de retiro duplicada');
    }
    const row = { ...data, id: randomUUID() };
    this.rows.set(row.id, row);
    return { ...row };
  };

  readonly transition: WithdrawalRepository['transition'] = async (withdrawal, from) => {
    if (this.rows.get(withdrawal.id)?.status !== from) return false;
    this.rows.set(withdrawal.id, { ...withdrawal });
    return true;
  };

  readonly findById: WithdrawalRepository['findById'] = async (fundId, id) =>
    this.copy(this.inFund(fundId).find((row) => row.id === id));

  readonly findByIdempotencyKey: WithdrawalRepository['findByIdempotencyKey'] = async (
    fundId,
    key,
  ) => this.copy(this.inFund(fundId).find((row) => row.idempotencyKey === key));

  readonly list: WithdrawalRepository['list'] = async (
    fundId,
    { page, limit, status, beneficiaryId },
  ) => {
    const found = this.inFund(fundId)
      .filter((row) => !status || row.status === status)
      .filter((row) => !beneficiaryId || row.beneficiaryId === beneficiaryId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
    const items = found.slice((page - 1) * limit, page * limit).map((row) => ({ ...row }));
    return { items, total: found.length };
  };

  readonly reservedUsdMinor: WithdrawalRepository['reservedUsdMinor'] = async (fundId) =>
    this.inFund(fundId)
      .filter((row) => RESERVING_STATUSES.includes(row.status))
      .reduce((total, row) => total + row.usdAmountMinor, 0);

  private inFund(fundId: string): Withdrawal[] {
    return [...this.rows.values()].filter((row) => row.fundId === fundId);
  }

  private copy(row: Withdrawal | undefined): Withdrawal | null {
    return row ? { ...row } : null;
  }
}
