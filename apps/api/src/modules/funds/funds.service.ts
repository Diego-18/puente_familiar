import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { IdentityDocument } from '../../common/documents/document-catalog';
import type { PaginationMetaDto } from '../../common/dto/pagination.dto';
import { maskDocumentNumber } from '../../common/utils/mask-document';
import { NotificationsService } from '../notifications/notifications.service';
import { parseIdentityDocument, type DocumentInput } from '../users/identity-document';
import type { User } from '../users/users.repository';
import { UsersService } from '../users/users.service';
import { FUND_NOT_FOUND, requireActiveMember } from './funds.membership';
import { applyChanges, defaultPermissions } from './funds.permissions';
import {
  DuplicatePendingInvitationError,
  FUND_STORE,
  type FundRepositories,
  type FundStore,
} from './funds.repository';
import type {
  AuditEvent,
  Fund,
  FundInvitation,
  FundMember,
  FundRole,
  InvitationResponse,
  InvitationStatus,
  Page,
  PageQuery,
  Permissions,
} from './funds.types';

const INVITATION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const MEMBER_NOT_FOUND = 'No existe un integrante con el id indicado';
const INVITATION_NOT_FOUND = 'No existe una invitación con el id indicado';
const NOT_ALLOWED = 'No tiene permiso para esta operación';
const LAST_ADMINISTRATOR = 'El fondo debe conservar al menos un administrador';
const ALREADY_MEMBER = 'Esa persona ya es integrante activa del fondo';
const ALREADY_INVITED = 'Ya hay una invitación pendiente para ese documento';

export interface MemberChanges {
  roles?: FundRole[];
  permissions?: Partial<Permissions>;
}

export interface MemberView {
  member: FundMember;
  document: IdentityDocument;
  /** Nombre actual de la cuenta (010, FR-001). */
  name: string;
}

/** La invitación con el nombre del fondo, para decidir sin ser integrante (010, FR-002). */
export type InvitationView = FundInvitation & { fundName: string };

export interface Paged<T> {
  items: T[];
  meta: PaginationMetaDto;
}

@Injectable()
export class FundsService {
  constructor(
    @Inject(FUND_STORE) private readonly store: FundStore,
    private readonly users: UsersService,
    private readonly notifications: NotificationsService,
  ) {}

  async createFund(creator: User, name: string): Promise<Fund> {
    // Decisión del usuario: todo integrante debe poder identificarse por documento.
    if (!creator.document) {
      throw new UnprocessableEntityException('Registra tu documento antes de crear un fondo');
    }

    return this.store.transaction(null, async (repos) => {
      const now = new Date().toISOString();
      const fund = await repos.funds.create({
        name: name.trim(),
        baseCurrency: 'USD',
        createdBy: creator.id,
        createdAt: now,
        updatedAt: now,
      });
      await repos.members.create(this.newMember(fund.id, creator.id, ['administrator'], now));
      await this.record(repos, {
        actorUserId: creator.id,
        fundId: fund.id,
        action: 'fund.created',
        entity: 'fund',
        entityId: fund.id,
        before: null,
        after: { name: fund.name },
      });
      return fund;
    });
  }

  async listFunds(userId: string, query: PageQuery): Promise<Paged<Fund>> {
    return this.paged(await this.store.funds.findByMember(userId, query), query);
  }

  async getFund(userId: string, fundId: string): Promise<Fund> {
    await requireActiveMember(this.store.members, fundId, userId);
    const fund = await this.store.funds.findById(fundId);
    if (!fund) throw new NotFoundException(FUND_NOT_FOUND);
    return fund;
  }

  async listMembers(userId: string, fundId: string, query: PageQuery): Promise<Paged<MemberView>> {
    await requireActiveMember(this.store.members, fundId, userId);
    const { items, total } = await this.store.members.listActive(fundId, query);
    const views = await Promise.all(items.map((member) => this.toView(member)));
    return this.paged({ items: views, total }, query);
  }

  async updateMember(
    userId: string,
    fundId: string,
    memberId: string,
    changes: MemberChanges,
  ): Promise<MemberView> {
    if (!changes.roles && !changes.permissions) {
      throw new UnprocessableEntityException('Indica roles o permisos para cambiar');
    }

    const updated = await this.store.transaction(fundId, async (repos) => {
      await this.requireAdministrator(repos, fundId, userId);
      const member = await this.requireTarget(repos, fundId, memberId);
      const next = applyChanges(member, changes);
      if (!next.roles.includes('administrator')) {
        await this.ensureAnotherAdministrator(repos, member);
      }

      const saved = await repos.members.update({ ...member, ...next });
      await this.record(repos, {
        actorUserId: userId,
        fundId,
        action: 'member.updated',
        entity: 'member',
        entityId: member.id,
        before: { roles: member.roles, permissions: member.permissions },
        after: { ...next },
      });
      return saved;
    });
    await this.notifications.notify({
      type: 'member.roles_changed',
      fundId,
      actorId: userId,
      recipients: async () => [updated.userId],
    });
    return this.toView(updated);
  }

  async removeMember(userId: string, fundId: string, memberId: string): Promise<void> {
    await this.store.transaction(fundId, async (repos) => {
      await this.requireAdministrator(repos, fundId, userId);
      const member = await this.requireTarget(repos, fundId, memberId);
      await this.ensureAnotherAdministrator(repos, member);

      await repos.members.update({
        ...member,
        status: 'removed',
        removedAt: new Date().toISOString(),
      });
      await this.record(repos, {
        actorUserId: userId,
        fundId,
        action: 'member.removed',
        entity: 'member',
        entityId: member.id,
        before: { status: 'active', roles: member.roles },
        after: { status: 'removed' },
      });
    });
  }

  async createInvitation(
    userId: string,
    fundId: string,
    { roles, ...input }: DocumentInput & { roles: FundRole[] },
  ): Promise<InvitationView> {
    await this.requireAdministrator(this.store, fundId, userId);
    const document = parseIdentityDocument(input);
    const invitee = await this.users.findByDocument(document);
    // Fuera de la transacción: una vencida no debe impedir reinvitar (R6).
    await this.store.invitations.expireOverdue({ fundId }, new Date().toISOString());

    let created: FundInvitation;
    try {
      created = await this.store.transaction(fundId, async (repos) => {
        await this.requireAdministrator(repos, fundId, userId);
        if (invitee) {
          const member = await repos.members.findByUser(fundId, invitee.id);
          if (member?.status === 'active') throw new ConflictException(ALREADY_MEMBER);
        }

        const now = Date.now();
        const invitation = await repos.invitations.create({
          fundId,
          document,
          roles,
          status: 'pending',
          createdBy: userId,
          createdAt: new Date(now).toISOString(),
          expiresAt: new Date(now + INVITATION_TTL_MS).toISOString(),
          respondedAt: null,
        });
        await this.record(repos, {
          actorUserId: userId,
          fundId,
          action: 'invitation.created',
          entity: 'invitation',
          entityId: invitation.id,
          before: null,
          after: this.auditInvitation(invitation),
        });
        return invitation;
      });
    } catch (error) {
      if (error instanceof DuplicatePendingInvitationError) {
        throw new ConflictException(ALREADY_INVITED);
      }
      throw error;
    }
    // Sin cuenta con ese documento no hay a quién avisar todavía (008, D8).
    await this.notifications.notify({
      type: 'invitation.created',
      fundId,
      actorId: userId,
      recipients: async () => (invitee ? [invitee.id] : []),
    });
    return this.toInvitationView(created);
  }

  async listFundInvitations(
    userId: string,
    fundId: string,
    query: PageQuery & { status?: InvitationStatus },
  ): Promise<Paged<InvitationView>> {
    await this.requireAdministrator(this.store, fundId, userId);
    await this.store.invitations.expireOverdue({ fundId }, new Date().toISOString());
    return this.pagedInvitations(await this.store.invitations.list({ fundId }, query), query);
  }

  async listMyInvitations(user: User, query: PageQuery): Promise<Paged<InvitationView>> {
    const { document } = user;
    if (!document) return this.paged({ items: [], total: 0 }, query);

    await this.store.invitations.expireOverdue({ document }, new Date().toISOString());
    const page = await this.store.invitations.list({ document }, { ...query, status: 'pending' });
    return this.pagedInvitations(page, query);
  }

  async respondInvitation(
    user: User,
    invitationId: string,
    status: InvitationResponse,
  ): Promise<InvitationView> {
    // Se rechaza antes de buscar, para no revelar si la invitación existe (D9).
    if (status !== 'cancelled' && !user.document) {
      throw new ForbiddenException('Registra tu documento para responder invitaciones');
    }

    const found = await this.store.invitations.findById(invitationId);
    if (!found) throw new NotFoundException(INVITATION_NOT_FOUND);
    const { fundId } = found;
    await this.authorizeResponse(user, found, status);
    // Fuera de la transacción: el vencimiento se conserva aunque la respuesta falle.
    await this.store.invitations.expireOverdue({ fundId }, new Date().toISOString());

    const answered = await this.store.transaction(fundId, async (repos) => {
      const invitation = await repos.invitations.findById(invitationId);
      if (invitation?.status !== 'pending') {
        throw new ConflictException('La invitación ya no está pendiente');
      }
      if (status === 'cancelled') await this.requireAdministrator(repos, fundId, user.id);

      const now = new Date().toISOString();
      if (status === 'accepted') await this.activateMember(repos, invitation, user.id, now);

      const saved = await repos.invitations.update({ ...invitation, status, respondedAt: now });
      await this.record(repos, {
        actorUserId: user.id,
        fundId,
        action: `invitation.${status}`,
        entity: 'invitation',
        entityId: invitationId,
        before: this.auditInvitation(invitation),
        after: this.auditInvitation(saved),
      });
      return saved;
    });
    return this.toInvitationView(answered);
  }

  /** Aceptar y rechazar: solo el documento invitado. Cancelar: solo el administrador. */
  private async authorizeResponse(
    user: User,
    { fundId, document }: FundInvitation,
    status: InvitationResponse,
  ): Promise<void> {
    const invited =
      user.document?.country === document.country &&
      user.document.documentType === document.documentType &&
      user.document.documentNumber === document.documentNumber;
    const member = await this.store.members.findByUser(fundId, user.id);
    const active = member?.status === 'active' ? member : null;

    if (status === 'cancelled' ? active?.roles.includes('administrator') : invited) return;
    if (invited || active) throw new ForbiddenException(NOT_ALLOWED);
    throw new NotFoundException(INVITATION_NOT_FOUND);
  }

  /** Una sola fila por fondo y persona: reinvitar reactiva la membresía retirada. */
  private async activateMember(
    repos: FundRepositories,
    { fundId, roles }: FundInvitation,
    userId: string,
    now: string,
  ): Promise<void> {
    const existing = await repos.members.findByUser(fundId, userId);
    if (existing?.status === 'active') throw new ConflictException(ALREADY_MEMBER);

    const data = this.newMember(fundId, userId, roles, now);
    if (existing) await repos.members.update({ ...data, id: existing.id });
    else await repos.members.create(data);
  }

  private newMember(
    fundId: string,
    userId: string,
    roles: FundRole[],
    joinedAt: string,
  ): Omit<FundMember, 'id'> {
    return {
      fundId,
      userId,
      roles,
      permissions: defaultPermissions(roles),
      status: 'active',
      joinedAt,
      removedAt: null,
    };
  }

  private async requireAdministrator(
    repos: FundRepositories,
    fundId: string,
    userId: string,
  ): Promise<void> {
    const member = await requireActiveMember(repos.members, fundId, userId);
    if (!member.roles.includes('administrator')) throw new ForbiddenException(NOT_ALLOWED);
  }

  private async requireTarget(
    repos: FundRepositories,
    fundId: string,
    memberId: string,
  ): Promise<FundMember> {
    const member = await repos.members.findById(memberId);
    if (member?.fundId !== fundId || member.status !== 'active') {
      throw new NotFoundException(MEMBER_NOT_FOUND);
    }
    return member;
  }

  /** Llamar dentro de la transacción: antes de quitarle la administración a alguien. */
  private async ensureAnotherAdministrator(
    repos: FundRepositories,
    member: FundMember,
  ): Promise<void> {
    if (!member.roles.includes('administrator')) return;
    if ((await repos.members.countActiveAdministrators(member.fundId)) <= 1) {
      throw new ConflictException(LAST_ADMINISTRATOR);
    }
  }

  private async toView(member: FundMember): Promise<MemberView> {
    const user = await this.users.findById(member.userId);
    // Imposible en condiciones normales: sin documento no hay membresía y la
    // cuenta de un integrante no se puede borrar ni quitar su documento.
    if (!user?.document) throw new Error(`Integrante ${member.id} sin cuenta o sin documento`);
    return { member, document: user.document, name: user.name };
  }

  private async toInvitationView(invitation: FundInvitation): Promise<InvitationView> {
    const fund = await this.store.funds.findById(invitation.fundId);
    // Imposible: los fondos no se borran.
    if (!fund) throw new Error(`Invitación ${invitation.id} sin fondo`);
    return { ...invitation, fundName: fund.name };
  }

  private async pagedInvitations(
    { items, total }: Page<FundInvitation>,
    query: PageQuery,
  ): Promise<Paged<InvitationView>> {
    const views = await Promise.all(items.map((item) => this.toInvitationView(item)));
    return this.paged({ items: views, total }, query);
  }

  private auditInvitation({ document, roles, status }: FundInvitation) {
    return {
      status,
      roles,
      document: `${document.country} ${document.documentType} ${maskDocumentNumber(document.documentNumber)}`,
    };
  }

  private record(repos: FundRepositories, event: Omit<AuditEvent, 'createdAt'>): Promise<void> {
    return repos.audit.append({ ...event, createdAt: new Date().toISOString() });
  }

  private paged<T>({ items, total }: Page<T>, { page, limit }: PageQuery): Paged<T> {
    return { items, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }
}
