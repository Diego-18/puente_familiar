import { randomUUID } from 'node:crypto';
import { PAGE, setup as setupLedger } from '../../contributions/__tests__/fixtures';
import type { Currency } from '../../exchange-rates/exchange-rates.types';
import { InMemoryNotificationsRepository } from '../../notifications/in-memory-notifications.repository';
import { NotificationsService } from '../../notifications/notifications.service';
import { WithdrawalsService } from '../withdrawals.service';

export { PAGE };

/** Fondo con 300 USD: `maria` administra, `carlos` aporta y `andrea` es beneficiaria. */
export async function setup() {
  const base = setupLedger();
  const notificationRows = new InMemoryNotificationsRepository();
  const notifications = new NotificationsService(notificationRows);
  const withdrawals = new WithdrawalsService(base.ledger, base.funds, base.rates, notifications);
  const maria = await base.addMember(['administrator']);
  const carlos = await base.addMember(['contributor']);
  const andrea = await base.addMember(['beneficiary']);
  const contribution = await base.contribute(carlos);

  const request = async (
    userId = andrea,
    input: Partial<{ usdAmountMinor: number; deliveryCurrency: Currency }> = {},
    key: string = randomUUID(),
  ) => {
    const result = await withdrawals.create(userId, base.fundId, key, {
      usdAmountMinor: 10_000,
      deliveryCurrency: 'COP',
      ...input,
    });
    return result.withdrawal;
  };

  const decide = (
    id: string,
    status: 'approved' | 'rejected' | 'cancelled',
    userId = status === 'cancelled' ? andrea : maria,
  ) =>
    withdrawals.update(userId, base.fundId, id, {
      status,
      reason: status === 'rejected' ? 'Falta el soporte' : undefined,
    });

  const disburse = (id: string, userId = maria, key: string = randomUUID()) =>
    withdrawals.disburse(userId, base.fundId, id, key);

  const reserved = () => base.ledger.withdrawals.reservedUsdMinor(base.fundId);
  const balance = () => base.ledger.ledger.balanceUsdMinor(base.fundId);

  return {
    ...base,
    ledgerService: base.service,
    withdrawals,
    notifications,
    notificationRows,
    maria,
    carlos,
    andrea,
    contribution,
    request,
    decide,
    disburse,
    reserved,
    balance,
  };
}
