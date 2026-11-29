import type { LedgerRepositories } from './ledger.repository';

/**
 * Saldo disponible = contable − reservas activas (007, D2). Solo es fiable dentro
 * de la transacción del fondo; las consultas van en serie por compartir conexión.
 */
export async function availableUsdMinor(
  { ledger, withdrawals }: Pick<LedgerRepositories, 'ledger' | 'withdrawals'>,
  fundId: string,
): Promise<number> {
  const balance = await ledger.balanceUsdMinor(fundId);
  return balance - (await withdrawals.reservedUsdMinor(fundId));
}
