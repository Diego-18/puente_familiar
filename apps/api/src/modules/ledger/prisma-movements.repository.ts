import type { PrismaService } from '../../common/database/prisma.service';
import type { Prisma } from '../../generated/prisma/client';
import type { Currency } from '../exchange-rates/exchange-rates.types';
import type { Page, StoredAuditEvent } from '../funds/funds.types';
import {
  LEDGER_LINE_BY_ACTION,
  type MovementFilter,
  type MovementRecord,
  type MovementsRepository,
} from './movements.repository';

type AuditRow = Prisma.AuditEventGetPayload<object>;

const toEvent = ({ fundId, entity, before, after, createdAt, ...row }: AuditRow) => ({
  ...row,
  // La consulta filtra por fondo, así que nunca es nulo.
  fundId: fundId!,
  entity: entity as StoredAuditEvent['entity'],
  before: before as StoredAuditEvent['before'],
  after: after as StoredAuditEvent['after'],
  createdAt: createdAt.toISOString(),
});

/** Solo consultas sobre `audit_events` y `ledger_entries` (D1, D2). */
export class PrismaMovementsRepository implements MovementsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async ownedWithdrawalIds(fundId: string, userId: string): Promise<string[]> {
    const rows = await this.prisma.withdrawal.findMany({
      where: { fundId, beneficiaryId: userId },
      select: { id: true },
    });
    return rows.map(({ id }) => id);
  }

  async list(
    fundId: string,
    { page, limit, actions, from, to, ownedBy }: MovementFilter,
  ): Promise<Page<MovementRecord>> {
    const where: Prisma.AuditEventWhereInput = {
      fundId,
      action: { in: actions },
      createdAt: {
        gte: from ? new Date(from) : undefined,
        lte: to ? new Date(to) : undefined,
      },
      OR: ownedBy && [{ actorUserId: ownedBy.userId }, { entityId: { in: ownedBy.entityIds } }],
    };
    const [rows, total] = await Promise.all([
      this.prisma.auditEvent.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.auditEvent.count({ where }),
    ]);
    return { items: await this.withLines(fundId, rows.map(toEvent)), total };
  }

  /** Una sola consulta al libro mayor para toda la página. */
  private async withLines(fundId: string, events: StoredAuditEvent[]): Promise<MovementRecord[]> {
    const referenceIds = events
      .filter((event) => LEDGER_LINE_BY_ACTION[event.action])
      .map((event) => event.entityId);
    const lines = referenceIds.length
      ? await this.prisma.ledgerEntry.findMany({
          where: { fundId, referenceId: { in: referenceIds } },
        })
      : [];

    return events.map((event) => {
      const referenceType = LEDGER_LINE_BY_ACTION[event.action];
      const line = lines.find(
        (row) => row.referenceType === referenceType && row.referenceId === event.entityId,
      );
      return {
        event,
        line: line
          ? { currency: line.currency as Currency, usdAmountMinor: Number(line.usdAmountMinor) }
          : null,
      };
    });
  }
}
