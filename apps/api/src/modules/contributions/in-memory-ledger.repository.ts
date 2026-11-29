import { randomUUID } from 'node:crypto';
import type { FundStore } from '../funds/funds.repository';
import { InMemoryWithdrawalRepository } from '../withdrawals/in-memory-withdrawals.repository';
import {
  type LedgerRepositories,
  type LedgerRepository,
  type LedgerStore,
} from './ledger.repository';
import type { ContributionLines, LedgerEntry } from './ledger.types';

export class InMemoryLedgerStore implements LedgerStore {
  /** Lo lee también el historial (`008`); el puerto solo permite insertar. */
  readonly entries: LedgerEntry[] = [];
  readonly withdrawals = new InMemoryWithdrawalRepository();

  /** Reutiliza la transacción de fondos, que ya serializa y revierte. */
  constructor(private readonly funds: FundStore) {}

  readonly ledger: LedgerRepository = {
    append: async (data) => {
      // Las mismas restricciones únicas que la tabla.
      const duplicated = this.entries.some(
        (entry) =>
          entry.fundId === data.fundId &&
          ((data.idempotencyKey !== null && entry.idempotencyKey === data.idempotencyKey) ||
            (entry.referenceType === data.referenceType &&
              entry.referenceId === data.referenceId &&
              entry.direction === data.direction)),
      );
      if (duplicated) throw new Error('Línea de libro mayor duplicada');

      const entry = { ...data, id: randomUUID() };
      this.entries.push(entry);
      return { ...entry };
    },
    findContribution: async (fundId, contributionId) =>
      this.lines(this.contributions(fundId).find((entry) => entry.referenceId === contributionId)),
    findByIdempotencyKey: async (fundId, key) =>
      this.lines(
        this.entries.find((entry) => entry.fundId === fundId && entry.idempotencyKey === key),
      ),
    listContributions: async (fundId, { page, limit, contributorId }) => {
      const found = this.contributions(fundId)
        .filter((entry) => !contributorId || entry.actorUserId === contributorId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
      const items = found
        .slice((page - 1) * limit, page * limit)
        .map((entry) => this.lines(entry)!);
      return { items, total: found.length };
    },
    balanceUsdMinor: async (fundId) =>
      this.entries
        .filter((entry) => entry.fundId === fundId)
        .reduce(
          (total, { direction, usdAmountMinor }) =>
            total + (direction === 'CREDIT' ? usdAmountMinor : -usdAmountMinor),
          0,
        ),
  };

  transaction<T>(fundId: string, work: (repos: LedgerRepositories) => Promise<T>): Promise<T> {
    return this.funds.transaction(fundId, async ({ members, audit }) => {
      const written = this.entries.length;
      const restoreWithdrawals = this.withdrawals.snapshot();
      try {
        const { ledger, withdrawals } = this;
        return await work({ ledger, withdrawals, members, audit });
      } catch (error) {
        this.entries.length = written;
        restoreWithdrawals();
        throw error;
      }
    });
  }

  private contributions(fundId: string): LedgerEntry[] {
    return this.entries.filter(
      (entry) => entry.fundId === fundId && entry.referenceType === 'contribution',
    );
  }

  private lines(entry: LedgerEntry | undefined): ContributionLines | null {
    if (!entry) return null;
    const reversal = this.entries.find(
      (other) => other.referenceType === 'reversal' && other.referenceId === entry.referenceId,
    );
    return { entry: { ...entry }, reversal: reversal ? { ...reversal } : null };
  }
}
