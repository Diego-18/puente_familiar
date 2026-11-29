import { randomUUID } from 'node:crypto';
import type { PrismaService } from '../../common/database/prisma.service';
import type { ExchangeRatesRepository } from './exchange-rates.repository';
import {
  CURRENCIES,
  RATE_DECIMALS,
  type Currency,
  type ExchangeRate,
} from './exchange-rates.types';

const SOURCE_NAME = 'open.er-api';

export class PrismaExchangeRatesRepository implements ExchangeRatesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Una consulta por moneda: cada una usa el índice `(quote, fetched_at DESC)`. */
  async findLatest(): Promise<ExchangeRate[]> {
    const rows = await Promise.all(
      CURRENCIES.map((quote) =>
        this.prisma.exchangeRate.findFirst({ where: { quote }, orderBy: { fetchedAt: 'desc' } }),
      ),
    );
    return rows.flatMap((row) =>
      row
        ? [
            {
              quote: row.quote as Currency,
              rate: row.rate.toFixed(RATE_DECIMALS),
              sourceUpdatedAt: row.sourceUpdatedAt.toISOString(),
              fetchedAt: row.fetchedAt.toISOString(),
            },
          ]
        : [],
    );
  }

  async saveCapture(rates: ExchangeRate[]): Promise<void> {
    await this.prisma.exchangeRate.createMany({
      data: rates.map((rate) => ({ id: randomUUID(), source: SOURCE_NAME, ...rate })),
      skipDuplicates: true,
    });
  }
}
