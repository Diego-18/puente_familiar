import type { IdentityDocument } from '../../common/documents/document-catalog';
import type {
  AuditEvent,
  Fund,
  FundInvitation,
  FundMember,
  InvitationStatus,
  Page,
  PageQuery,
} from './funds.types';

/** Token único: los cuatro puertos comparten almacenamiento y transacción. */
export const FUND_STORE = Symbol('FUND_STORE');

/** El almacenamiento rechazó una segunda invitación pendiente al mismo documento. */
export class DuplicatePendingInvitationError extends Error {}

export interface FundRepository {
  create(data: Omit<Fund, 'id'>): Promise<Fund>;
  findById(id: string): Promise<Fund | null>;
  /** Fondos donde la persona es integrante activo, del más reciente al más antiguo. */
  findByMember(userId: string, query: PageQuery): Promise<Page<Fund>>;
}

export interface MemberRepository {
  create(data: Omit<FundMember, 'id'>): Promise<FundMember>;
  update(member: FundMember): Promise<FundMember>;
  findById(id: string): Promise<FundMember | null>;
  /** Incluye membresías retiradas: hay una sola fila por fondo y persona. */
  findByUser(fundId: string, userId: string): Promise<FundMember | null>;
  listActive(fundId: string, query: PageQuery): Promise<Page<FundMember>>;
  countActiveAdministrators(fundId: string): Promise<number>;
  listActiveAdministrators(fundId: string): Promise<FundMember[]>;
  hasActiveMembership(userId: string): Promise<boolean>;
}

export type InvitationScope = { fundId: string } | { document: IdentityDocument };

export interface InvitationRepository {
  create(data: Omit<FundInvitation, 'id'>): Promise<FundInvitation>;
  update(invitation: FundInvitation): Promise<FundInvitation>;
  findById(id: string): Promise<FundInvitation | null>;
  list(
    scope: InvitationScope,
    query: PageQuery & { status?: InvitationStatus },
  ): Promise<Page<FundInvitation>>;
  /** Marca `expired` las pendientes cuyo plazo venció (R6). */
  expireOverdue(scope: InvitationScope, now: string): Promise<void>;
  hasPending(document: IdentityDocument, now: string): Promise<boolean>;
}

/** Solo inserta: la auditoría no se actualiza ni se borra. */
export interface AuditRepository {
  append(event: AuditEvent): Promise<void>;
  hasActor(userId: string): Promise<boolean>;
}

export interface FundRepositories {
  funds: FundRepository;
  members: MemberRepository;
  invitations: InvitationRepository;
  audit: AuditRepository;
}

export interface FundStore extends FundRepositories {
  /**
   * Ejecuta `work` de forma atómica. Con `fundId`, las transacciones sobre ese
   * fondo se serializan (D4), para que las comprobaciones sigan valiendo al escribir.
   */
  transaction<T>(fundId: string | null, work: (repos: FundRepositories) => Promise<T>): Promise<T>;
}
