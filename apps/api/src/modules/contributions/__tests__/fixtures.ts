import { randomUUID } from 'node:crypto';
import { sourceRates } from '../../exchange-rates/__tests__/fixtures';
import { ExchangeRatesService } from '../../exchange-rates/exchange-rates.service';
import { InMemoryExchangeRatesRepository } from '../../exchange-rates/in-memory-exchange-rates.repository';
import { defaultPermissions } from '../../funds/funds.permissions';
import type { FundRole } from '../../funds/funds.types';
import { InMemoryFundStore } from '../../funds/in-memory-funds.repository';
import { ContributionsService } from '../contributions.service';
import { InMemoryLedgerStore } from '../in-memory-ledger.repository';

export const PAGE = { page: 1, limit: 20 };

/** Servicio real sobre almacenes en memoria; solo la fuente externa es un doble. */
export function setup() {
  const funds = new InMemoryFundStore();
  const ledger = new InMemoryLedgerStore(funds);
  const fetchLatest = jest.fn().mockResolvedValue(sourceRates());
  const rates = new ExchangeRatesService(new InMemoryExchangeRatesRepository(), { fetchLatest });
  const service = new ContributionsService(ledger, funds, rates);
  const fundId = randomUUID();

  const addMember = async (roles: FundRole[] = ['contributor'], targetFund = fundId) => {
    const userId = randomUUID();
    await funds.members.create({
      fundId: targetFund,
      userId,
      roles,
      permissions: defaultPermissions(roles),
      status: 'active',
      joinedAt: new Date().toISOString(),
      removedAt: null,
    });
    return userId;
  };

  const contribute = async (
    userId: string,
    input: Partial<{ amountMinor: number; currency: 'USD' | 'EUR' | 'COP'; note: string }> = {},
    key: string = randomUUID(),
  ) => {
    const result = await service.create(userId, fundId, key, {
      amountMinor: 30_000,
      currency: 'USD',
      ...input,
    });
    return result.contribution;
  };

  return { funds, ledger, rates, service, fetchLatest, fundId, addMember, contribute };
}
