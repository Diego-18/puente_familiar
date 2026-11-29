import type { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { sourceRates } from '../src/modules/exchange-rates/__tests__/fixtures';
import { RATES_SOURCE } from '../src/modules/exchange-rates/open-er-api.client';
import { api, createAccount, createFund, join, type Account } from './funds-helpers';
import { createTestApp } from './helpers';

/** `maria` administra (sin permiso de aportar), `carlos` aporta y `andrea` solo integra. */
export interface Family {
  app: INestApplication;
  maria: Account;
  carlos: Account;
  andrea: Account;
  fundId: string;
}

export async function createFamily(app: INestApplication): Promise<Family> {
  const maria = await createAccount(app, 'maria');
  const carlos = await createAccount(app, 'carlos');
  const andrea = await createAccount(app, 'andrea');
  const fundId = await createFund(app, maria);
  await join(app, maria, fundId, carlos, ['contributor']);
  await join(app, maria, fundId, andrea, ['beneficiary']);
  return { app, maria, carlos, andrea, fundId };
}

/** App en memoria con tasas sintéticas: nunca se llama a la fuente real. */
export async function createFamilyWithRates(fetchLatest: jest.Mock): Promise<Family> {
  fetchLatest.mockReset().mockResolvedValue(sourceRates());
  return createFamily(
    await createTestApp((builder) =>
      builder.overrideProvider(RATES_SOURCE).useValue({ fetchLatest }),
    ),
  );
}

export const contribute = (
  { app, fundId }: Family,
  account: Account,
  body: object = { amountMinor: 30_000, currency: 'USD' },
  key: string = randomUUID(),
) =>
  api(app, account.token).post(`/funds/${fundId}/contributions`, body).set('Idempotency-Key', key);

export const reverse = (
  { app, fundId }: Family,
  account: Account,
  contributionId: string,
  body: object = { reason: 'Monto errado' },
) =>
  api(app, account.token).post(`/funds/${fundId}/contributions/${contributionId}/reversals`, body);
