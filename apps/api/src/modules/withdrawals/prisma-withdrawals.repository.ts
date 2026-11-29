import { Prisma, type Withdrawal as WithdrawalRow } from '../../generated/prisma/client';
import type { Currency } from '../exchange-rates/exchange-rates.types';
import type { WithdrawalRepository } from './withdrawals.repository';
import { RESERVING_STATUSES, type Withdrawal } from './withdrawals.types';

/** Las tasas se guardan y se devuelven con los 8 decimales de la tabla. */
const RATE_DECIMALS = 8;

const toDate = (value: string | null) => value && new Date(value);

const toWithdrawal = (row: WithdrawalRow): Withdrawal => ({
  ...row,
  usdAmountMinor: Number(row.usdAmountMinor),
  deliveryCurrency: row.deliveryCurrency as Currency,
  deliveryAmountMinor: row.deliveryAmountMinor === null ? null : Number(row.deliveryAmountMinor),
  rateApplied: row.rateApplied?.toFixed(RATE_DECIMALS) ?? null,
  rateAsOf: row.rateAsOf?.toISOString() ?? null,
  status: row.status as Withdrawal['status'],
  createdAt: row.createdAt.toISOString(),
  approvedAt: row.approvedAt?.toISOString() ?? null,
  disbursedAt: row.disbursedAt?.toISOString() ?? null,
});

const fromWithdrawal = (data: Omit<Withdrawal, 'id'>) => ({
  ...data,
  rateAsOf: toDate(data.rateAsOf),
  createdAt: new Date(data.createdAt),
  approvedAt: toDate(data.approvedAt),
  disbursedAt: toDate(data.disbursedAt),
});

/** Recibe la transacción del libro mayor, que ya bloquea la fila del fondo (D7). */
export function prismaWithdrawalRepository(db: Prisma.TransactionClient): WithdrawalRepository {
  const findOne = async (where: Prisma.WithdrawalWhereInput) => {
    const row = await db.withdrawal.findFirst({ where });
    return row && toWithdrawal(row);
  };

  return {
    create: async (data) =>
      toWithdrawal(await db.withdrawal.create({ data: fromWithdrawal(data) })),
    transition: async ({ id, ...data }, from) => {
      const { count } = await db.withdrawal.updateMany({
        where: { id, status: from },
        data: fromWithdrawal(data),
      });
      return count === 1;
    },
    findById: (fundId, id) => findOne({ fundId, id }),
    findByIdempotencyKey: (fundId, idempotencyKey) => findOne({ fundId, idempotencyKey }),
    // Consultas en serie: dentro de una transacción comparten una sola conexión.
    list: async (fundId, { page, limit, status, beneficiaryId }) => {
      const where = { fundId, status, beneficiaryId };
      const rows = await db.withdrawal.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      });
      const total = await db.withdrawal.count({ where });
      return { items: rows.map(toWithdrawal), total };
    },
    reservedUsdMinor: async (fundId) => {
      const { _sum } = await db.withdrawal.aggregate({
        where: { fundId, status: { in: [...RESERVING_STATUSES] } },
        _sum: { usdAmountMinor: true },
      });
      return Number(_sum.usdAmountMinor ?? 0);
    },
  };
}
