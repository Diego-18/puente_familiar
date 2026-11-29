import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { IdentityDocument } from '../../common/documents/document-catalog';
import {
  DuplicatePendingInvitationError,
  type AuditRepository,
  type FundRepositories,
  type FundRepository,
  type FundStore,
  type InvitationRepository,
  type InvitationScope,
  type MemberRepository,
} from './funds.repository';
import type {
  Fund,
  FundInvitation,
  FundMember,
  Page,
  PageQuery,
  StoredAuditEvent,
} from './funds.types';

const copy = <T>(value: T): T => structuredClone(value);

const sameDocument = (a: IdentityDocument, b: IdentityDocument): boolean =>
  a.country === b.country &&
  a.documentType === b.documentType &&
  a.documentNumber === b.documentNumber;

const inScope = (invitation: FundInvitation, scope: InvitationScope): boolean =>
  'fundId' in scope
    ? invitation.fundId === scope.fundId
    : sameDocument(invitation.document, scope.document);

function paginate<T>(items: T[], { page, limit }: PageQuery): Page<T> {
  return { items: copy(items.slice((page - 1) * limit, page * limit)), total: items.length };
}

@Injectable()
export class InMemoryFundStore implements FundStore {
  private fundRows = new Map<string, Fund>();
  private memberRows = new Map<string, FundMember>();
  private invitationRows = new Map<string, FundInvitation>();
  /** Lo leen las pruebas y el historial (`008`); el puerto solo permite insertar. */
  readonly auditLog: StoredAuditEvent[] = [];
  private queue: Promise<unknown> = Promise.resolve();

  readonly funds: FundRepository = {
    create: async (data) => this.insert(this.fundRows, data),
    findById: async (id) => this.read(this.fundRows, id),
    findByMember: async (userId, query) => {
      const ids = new Set(
        [...this.memberRows.values()]
          .filter((member) => member.userId === userId && member.status === 'active')
          .map((member) => member.fundId),
      );
      const items = [...this.fundRows.values()]
        .filter((fund) => ids.has(fund.id))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
      return paginate(items, query);
    },
  };

  readonly members: MemberRepository = {
    create: async (data) => this.insert(this.memberRows, data),
    update: async (member) => this.write(this.memberRows, member),
    findById: async (id) => this.read(this.memberRows, id),
    findByUser: async (fundId, userId) => {
      const found = [...this.memberRows.values()].find(
        (member) => member.fundId === fundId && member.userId === userId,
      );
      return found ? copy(found) : null;
    },
    listActive: async (fundId, query) =>
      paginate(
        this.activeMembers(fundId).sort(
          (a, b) => a.joinedAt.localeCompare(b.joinedAt) || a.id.localeCompare(b.id),
        ),
        query,
      ),
    countActiveAdministrators: async (fundId) => this.administrators(fundId).length,
    listActiveAdministrators: async (fundId) => copy(this.administrators(fundId)),
    hasActiveMembership: async (userId) =>
      [...this.memberRows.values()].some(
        (member) => member.userId === userId && member.status === 'active',
      ),
  };

  readonly invitations: InvitationRepository = {
    create: async (data) => {
      const duplicated = [...this.invitationRows.values()].some(
        (row) =>
          row.status === 'pending' &&
          row.fundId === data.fundId &&
          sameDocument(row.document, data.document),
      );
      if (duplicated) throw new DuplicatePendingInvitationError();
      return this.insert(this.invitationRows, data);
    },
    update: async (invitation) => this.write(this.invitationRows, invitation),
    findById: async (id) => this.read(this.invitationRows, id),
    list: async (scope, { status, ...query }) => {
      const items = [...this.invitationRows.values()]
        .filter((row) => inScope(row, scope) && (!status || row.status === status))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
      return paginate(items, query);
    },
    expireOverdue: async (scope, now) => {
      for (const row of this.invitationRows.values()) {
        if (row.status === 'pending' && row.expiresAt <= now && inScope(row, scope)) {
          this.invitationRows.set(row.id, { ...row, status: 'expired' });
        }
      }
    },
    hasPending: async (document, now) =>
      [...this.invitationRows.values()].some(
        (row) =>
          row.status === 'pending' && row.expiresAt > now && sameDocument(row.document, document),
      ),
  };

  readonly audit: AuditRepository = {
    append: async (event) => {
      this.auditLog.push({ ...copy(event), id: randomUUID() });
    },
    hasActor: async (userId) => this.auditLog.some((event) => event.actorUserId === userId),
  };

  // Una cola única basta en memoria; si `work` falla se restaura el estado previo.
  transaction<T>(
    _fundId: string | null,
    work: (repos: FundRepositories) => Promise<T>,
  ): Promise<T> {
    const run = this.queue.then(async () => {
      const funds = new Map(this.fundRows);
      const members = new Map(this.memberRows);
      const invitations = new Map(this.invitationRows);
      const audited = this.auditLog.length;
      try {
        return await work(this);
      } catch (error) {
        this.fundRows = funds;
        this.memberRows = members;
        this.invitationRows = invitations;
        this.auditLog.length = audited;
        throw error;
      }
    });
    this.queue = run.catch(() => undefined);
    return run;
  }

  private administrators(fundId: string): FundMember[] {
    return this.activeMembers(fundId).filter((member) => member.roles.includes('administrator'));
  }

  private activeMembers(fundId: string): FundMember[] {
    return [...this.memberRows.values()].filter(
      (member) => member.fundId === fundId && member.status === 'active',
    );
  }

  private insert<T extends { id: string }>(rows: Map<string, T>, data: Omit<T, 'id'>): T {
    return this.write(rows, { ...data, id: randomUUID() } as T);
  }

  private write<T extends { id: string }>(rows: Map<string, T>, row: T): T {
    rows.set(row.id, copy(row));
    return copy(row);
  }

  private read<T>(rows: Map<string, T>, id: string): T | null {
    const row = rows.get(id);
    return row ? copy(row) : null;
  }
}
