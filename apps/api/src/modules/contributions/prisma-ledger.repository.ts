import type { PrismaService } from '../../common/database/prisma.service';
import { Prisma, type LedgerEntry as LedgerRow } from '../../generated/prisma/client';
import type { Currency } from '../exchange-rates/exchange-rates.types';
import { fundTransaction } from '../funds/prisma-funds.repository';
import { prismaWithdrawalRepository } from '../withdrawals/prisma-withdrawals.repository';
import type { WithdrawalRepository } from '../withdrawals/withdrawals.repository';
import {
  type LedgerRepositories,
  type LedgerRepository,
  type LedgerStore,
} from './ledger.repository';
import type { ContributionLines, LedgerEntry } from './ledger.types';

/** Las tasas se guardan y se devuelven con los 8 decimales de la tabla. */
const RATE_DECIMALS = 8;

type Client = Prisma.TransactionClient;

const toEntry = (row: LedgerRow): LedgerEntry => ({
  ...row,
  direction: row.direction as LedgerEntry['direction'],
  amountMinor: Number(row.amountMinor),
  currency: row.currency as Currency,
  usdAmountMinor: Number(row.usdAmountMinor),
  rateApplied: row.rateApplied?.toFixed(RATE_DECIMALS) ?? null,
  rateAsOf: row.rateAsOf?.toISOString() ?? null,
  source: row.source as LedgerEntry['source'],
  referenceType: row.referenceType as LedgerEntry['referenceType'],
  createdAt: row.createdAt.toISOString(),
});

function ledgerRepository(db: Client): LedgerRepository {
  const withReversals = async (rows: LedgerRow[]): Promise<ContributionLines[]> => {
    if (!rows.length) return [];
    const reversals = await db.ledgerEntry.findMany({
      where: { referenceType: 'reversal', referenceId: { in: rows.map((row) => row.referenceId) } },
    });
    return rows.map((row) => {
      const reversal = reversals.find((other) => other.referenceId === row.referenceId);
      return { entry: toEntry(row), reversal: reversal ? toEntry(reversal) : null };
    });
  };

  const findOne = async (where: Prisma.LedgerEntryWhereInput) => {
    const row = await db.ledgerEntry.findFirst({ where });
    return row ? (await withReversals([row]))[0] : null;
  };

  return {
    append: async (entry) =>
      toEntry(
        await db.ledgerEntry.create({
          data: {
            ...entry,
            rateAsOf: entry.rateAsOf && new Date(entry.rateAsOf),
            createdAt: new Date(entry.createdAt),
          },
        }),
      ),
    findContribution: (fundId, contributionId) =>
      findOne({ fundId, referenceId: contributionId, referenceType: 'contribution' }),
    findByIdempotencyKey: (fundId, key) => findOne({ fundId, idempotencyKey: key }),
    // Consultas en serie: dentro de una transacción comparten una sola conexión.
    listContributions: async (fundId, { page, limit, contributorId }) => {
      const where = { fundId, referenceType: 'contribution', actorUserId: contributorId };
      const rows = await db.ledgerEntry.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      });
      const total = await db.ledgerEntry.count({ where });
      return { items: await withReversals(rows), total };
    },
    balanceUsdMinor: async (fundId) => {
      const totals = await db.ledgerEntry.groupBy({
        by: ['direction'],
        where: { fundId },
        _sum: { usdAmountMinor: true },
      });
      return totals.reduce((balance, { direction, _sum }) => {
        const sum = Number(_sum.usdAmountMinor ?? 0);
        return balance + (direction === 'CREDIT' ? sum : -sum);
      }, 0);
    },
  };
}

export class PrismaLedgerStore implements LedgerStore {
  readonly ledger: LedgerRepository;
  readonly withdrawals: WithdrawalRepository;

  constructor(private readonly prisma: PrismaService) {
    this.ledger = ledgerRepository(prisma);
    this.withdrawals = prismaWithdrawalRepository(prisma);
  }

  transaction<T>(fundId: string, work: (repos: LedgerRepositories) => Promise<T>): Promise<T> {
    return fundTransaction(this.prisma, fundId, ({ members, audit }, tx) =>
      work({
        ledger: ledgerRepository(tx),
        withdrawals: prismaWithdrawalRepository(tx),
        members,
        audit,
      }),
    );
  }
}
