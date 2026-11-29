import type { Page, PageQuery } from '../funds/funds.types';
import type { Withdrawal, WithdrawalStatus } from './withdrawals.types';

/** Se accede a través de `LedgerStore`: reservas y libro mayor comparten transacción. */
export interface WithdrawalRepository {
  create(data: Omit<Withdrawal, 'id'>): Promise<Withdrawal>;
  /** Escribe solo si la solicitud sigue en `from`; `false` si otro ya la cambió (D4). */
  transition(withdrawal: Withdrawal, from: WithdrawalStatus): Promise<boolean>;
  findById(fundId: string, id: string): Promise<Withdrawal | null>;
  findByIdempotencyKey(fundId: string, key: string): Promise<Withdrawal | null>;
  /** De la más reciente a la más antigua; con `beneficiaryId`, solo las de esa persona. */
  list(
    fundId: string,
    query: PageQuery & { status?: WithdrawalStatus; beneficiaryId?: string },
  ): Promise<Page<Withdrawal>>;
  /** Suma en centavos de USD de las solicitudes que aún reservan saldo (D2). */
  reservedUsdMinor(fundId: string): Promise<number>;
}
