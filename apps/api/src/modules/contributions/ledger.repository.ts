import type { AuditRepository, MemberRepository } from '../funds/funds.repository';
import type { Page, PageQuery } from '../funds/funds.types';
import type { ContributionLines, LedgerEntry } from './ledger.types';

export const LEDGER_STORE = Symbol('LEDGER_STORE');

/** Solo inserta y consulta: el libro mayor no se actualiza ni se borra (D1). */
export interface LedgerRepository {
  append(entry: Omit<LedgerEntry, 'id'>): Promise<LedgerEntry>;
  findContribution(fundId: string, contributionId: string): Promise<ContributionLines | null>;
  findByIdempotencyKey(fundId: string, key: string): Promise<ContributionLines | null>;
  /** Del más reciente al más antiguo; con `contributorId`, solo los de esa persona. */
  listContributions(
    fundId: string,
    query: PageQuery & { contributorId?: string },
  ): Promise<Page<ContributionLines>>;
  /** Créditos menos débitos, en centavos de USD (FR-007). */
  balanceUsdMinor(fundId: string): Promise<number>;
}

export interface LedgerRepositories {
  ledger: LedgerRepository;
  members: MemberRepository;
  audit: AuditRepository;
}

export interface LedgerStore {
  ledger: LedgerRepository;
  /**
   * Ejecuta `work` de forma atómica y serializada por fondo: el libro mayor, la
   * membresía y la auditoría comparten transacción (R2, NFR-002).
   */
  transaction<T>(fundId: string, work: (repos: LedgerRepositories) => Promise<T>): Promise<T>;
}
