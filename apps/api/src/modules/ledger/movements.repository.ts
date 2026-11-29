import type { LedgerEntry } from '../contributions/ledger.types';
import type { Page, PageQuery, StoredAuditEvent } from '../funds/funds.types';

export const MOVEMENTS_REPOSITORY = Symbol('MOVEMENTS_REPOSITORY');

/** Eventos que además dejaron una línea en el libro mayor, y de qué clase (D6). */
export const LEDGER_LINE_BY_ACTION: Partial<Record<string, LedgerEntry['referenceType']>> = {
  'contribution.created': 'contribution',
  'contribution.reversed': 'reversal',
  'withdrawal.disbursed': 'withdrawal',
};

export interface MovementRecord {
  event: StoredAuditEvent;
  line: Pick<LedgerEntry, 'currency' | 'usdAmountMinor'> | null;
}

export interface MovementFilter extends PageQuery {
  /** Nombres de acción de la auditoría que se incluyen. */
  actions: string[];
  from?: string;
  to?: string;
  /** Limita a lo hecho por la persona o sobre sus objetos (D7). */
  ownedBy?: { userId: string; entityIds: string[] };
}

/** Solo lectura: el historial no se edita ni se borra (FR-003; D2). */
export interface MovementsRepository {
  ownedWithdrawalIds(fundId: string, userId: string): Promise<string[]>;
  /** Del más reciente al más antiguo. */
  list(fundId: string, filter: MovementFilter): Promise<Page<MovementRecord>>;
}
