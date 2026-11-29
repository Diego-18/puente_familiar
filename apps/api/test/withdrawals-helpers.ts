import { randomUUID } from 'node:crypto';
import { contribute, type Family } from './contributions-helpers';
import { api, createAccount, join, type Account } from './funds-helpers';

/** Aporta 300 USD al fondo de `contributions-helpers`; `andrea` es la beneficiaria. */
export async function fundFamily(family: Family): Promise<Family> {
  await contribute(family, family.carlos).expect(201);
  return family;
}

export const requestWithdrawal = (
  { app, fundId }: Family,
  account: Account,
  body: object = { usdAmountMinor: 10_000, deliveryCurrency: 'USD' },
  key: string = randomUUID(),
) => api(app, account.token).post(`/funds/${fundId}/withdrawals`, body).set('Idempotency-Key', key);

export const decide = (
  { app, fundId }: Family,
  account: Account,
  withdrawalId: string,
  body: object = { status: 'approved' },
) => api(app, account.token).patch(`/funds/${fundId}/withdrawals/${withdrawalId}`, body);

export const disburse = (
  { app, fundId }: Family,
  account: Account,
  withdrawalId: string,
  key: string = randomUUID(),
) =>
  api(app, account.token)
    .post(`/funds/${fundId}/withdrawals/${withdrawalId}/disbursements`, {})
    .set('Idempotency-Key', key);

/** Cuenta nueva que se une al fondo con los roles indicados. */
export async function addMember(
  { app, maria, fundId }: Family,
  name: string,
  roles: string[],
): Promise<Account> {
  const account = await createAccount(app, name);
  await join(app, maria, fundId, account, roles);
  return account;
}
