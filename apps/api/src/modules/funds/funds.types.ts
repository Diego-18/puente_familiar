import type { IdentityDocument } from '../../common/documents/document-catalog';

export const FUND_ROLES = ['contributor', 'administrator', 'beneficiary'] as const;
export type FundRole = (typeof FUND_ROLES)[number];

export const INVITATION_STATUSES = [
  'pending',
  'accepted',
  'rejected',
  'cancelled',
  'expired',
] as const;
export type InvitationStatus = (typeof INVITATION_STATUSES)[number];

export const INVITATION_RESPONSES = ['accepted', 'rejected', 'cancelled'] as const;
export type InvitationResponse = (typeof INVITATION_RESPONSES)[number];

export interface Permissions {
  canContribute: boolean;
  canRequestWithdrawal: boolean;
  canApproveWithdrawal: boolean;
  canViewIndividualContributions: boolean;
}

export interface Fund {
  id: string;
  name: string;
  baseCurrency: 'USD';
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface FundMember {
  id: string;
  fundId: string;
  userId: string;
  roles: FundRole[];
  permissions: Permissions;
  status: 'active' | 'removed';
  joinedAt: string;
  removedAt: string | null;
}

export interface FundInvitation {
  id: string;
  fundId: string;
  document: IdentityDocument;
  roles: FundRole[];
  status: InvitationStatus;
  createdBy: string;
  createdAt: string;
  expiresAt: string;
  respondedAt: string | null;
}

/** Registro de un cambio (NFR-002). `before` y `after` nunca llevan documentos completos. */
export interface AuditEvent {
  actorUserId: string;
  fundId: string;
  action: string;
  entity: 'fund' | 'member' | 'invitation' | 'contribution' | 'withdrawal';
  entityId: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  createdAt: string;
}

/** Evento ya guardado: el historial (`008`) lo identifica por su `id`. */
export type StoredAuditEvent = AuditEvent & { id: string };

export interface PageQuery {
  page: number;
  limit: number;
}

export interface Page<T> {
  items: T[];
  total: number;
}
