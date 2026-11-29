import type { InMemoryLedgerStore } from '../contributions/in-memory-ledger.repository';
import type { InMemoryFundStore } from '../funds/in-memory-funds.repository';
import type { Page, StoredAuditEvent } from '../funds/funds.types';
import {
  LEDGER_LINE_BY_ACTION,
  type MovementFilter,
  type MovementRecord,
  type MovementsRepository,
} from './movements.repository';

/** Lee los mismos registros que escriben `004`, `006` y `007` en memoria. */
export class InMemoryMovementsRepository implements MovementsRepository {
  constructor(
    private readonly funds: InMemoryFundStore,
    private readonly ledger: InMemoryLedgerStore,
  ) {}

  async ownedWithdrawalIds(fundId: string, userId: string): Promise<string[]> {
    const { items } = await this.ledger.withdrawals.list(fundId, {
      page: 1,
      limit: Number.MAX_SAFE_INTEGER,
      beneficiaryId: userId,
    });
    return items.map((withdrawal) => withdrawal.id);
  }

  async list(
    fundId: string,
    { page, limit, actions, from, to, ownedBy }: MovementFilter,
  ): Promise<Page<MovementRecord>> {
    const since = from ? Date.parse(from) : -Infinity;
    const until = to ? Date.parse(to) : Infinity;
    // Invertir antes de ordenar: a igual instante, primero lo registrado después.
    const found = [...this.funds.auditLog]
      .reverse()
      .filter((event) => {
        const at = Date.parse(event.createdAt);
        return (
          event.fundId === fundId &&
          actions.includes(event.action) &&
          at >= since &&
          at <= until &&
          (!ownedBy ||
            event.actorUserId === ownedBy.userId ||
            ownedBy.entityIds.includes(event.entityId))
        );
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const items = found.slice((page - 1) * limit, page * limit).map((event) => this.record(event));
    return { items, total: found.length };
  }

  private record(event: StoredAuditEvent): MovementRecord {
    const referenceType = LEDGER_LINE_BY_ACTION[event.action];
    const line = this.ledger.entries.find(
      (entry) =>
        entry.referenceType === referenceType &&
        entry.referenceId === event.entityId &&
        entry.fundId === event.fundId,
    );
    return {
      event: structuredClone(event),
      line: line ? { currency: line.currency, usdAmountMinor: line.usdAmountMinor } : null,
    };
  }
}
