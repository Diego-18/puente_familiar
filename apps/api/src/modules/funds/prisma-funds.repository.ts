import type { PrismaService } from '../../common/database/prisma.service';
import type { IdentityDocument } from '../../common/documents/document-catalog';
import {
  Prisma,
  type Fund as FundRow,
  type FundInvitation as InvitationRow,
  type FundMember as MemberRow,
} from '../../generated/prisma/client';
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
import type { Fund, FundInvitation, FundMember, FundRole, InvitationStatus } from './funds.types';

// https://www.prisma.io/docs/orm/reference/error-reference
const UNIQUE_VIOLATION = 'P2002';
// La base es remota: los 5 s por defecto se quedan cortos con varias consultas en cola.
const TRANSACTION_OPTIONS = { maxWait: 10_000, timeout: 20_000 };

type Client = Prisma.TransactionClient;

const toFund = (row: FundRow): Fund => ({
  ...row,
  baseCurrency: row.baseCurrency as Fund['baseCurrency'],
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

const toMember = (row: MemberRow): FundMember => ({
  id: row.id,
  fundId: row.fundId,
  userId: row.userId,
  roles: row.roles as FundRole[],
  permissions: {
    canContribute: row.canContribute,
    canRequestWithdrawal: row.canRequestWithdrawal,
    canApproveWithdrawal: row.canApproveWithdrawal,
    canViewIndividualContributions: row.canViewIndividualContributions,
  },
  status: row.status as FundMember['status'],
  joinedAt: row.joinedAt.toISOString(),
  removedAt: row.removedAt?.toISOString() ?? null,
});

const fromMember = ({ permissions, joinedAt, removedAt, ...member }: Omit<FundMember, 'id'>) => ({
  ...member,
  ...permissions,
  joinedAt: new Date(joinedAt),
  removedAt: removedAt ? new Date(removedAt) : null,
});

const toInvitation = (row: InvitationRow): FundInvitation => {
  const { country, documentType, documentNumber, ...invitation } = row;
  return {
    ...invitation,
    document: { country, documentType, documentNumber } as IdentityDocument,
    roles: row.roles as FundRole[],
    status: row.status as InvitationStatus,
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    respondedAt: row.respondedAt?.toISOString() ?? null,
  };
};

const fromInvitation = ({ document, ...invitation }: Omit<FundInvitation, 'id'>) => ({
  ...invitation,
  ...document,
  createdAt: new Date(invitation.createdAt),
  expiresAt: new Date(invitation.expiresAt),
  respondedAt: invitation.respondedAt ? new Date(invitation.respondedAt) : null,
});

const invitationWhere = (scope: InvitationScope): Prisma.FundInvitationWhereInput =>
  'fundId' in scope ? { fundId: scope.fundId } : { ...scope.document };

const skip = ({ page, limit }: { page: number; limit: number }) => ({
  skip: (page - 1) * limit,
  take: limit,
});

const activeAdministrators = (fundId: string) => ({
  fundId,
  status: 'active',
  roles: { has: 'administrator' },
});

function repositories(db: Client): FundRepositories {
  const funds: FundRepository = {
    create: async (data) =>
      toFund(
        await db.fund.create({
          data: {
            ...data,
            createdAt: new Date(data.createdAt),
            updatedAt: new Date(data.updatedAt),
          },
        }),
      ),
    findById: async (id) => {
      const row = await db.fund.findUnique({ where: { id } });
      return row && toFund(row);
    },
    // Consultas en serie: dentro de una transacción comparten una sola conexión.
    findByMember: async (userId, query) => {
      const where = { members: { some: { userId, status: 'active' } } };
      const rows = await db.fund.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        ...skip(query),
      });
      return { items: rows.map(toFund), total: await db.fund.count({ where }) };
    },
  };

  const members: MemberRepository = {
    create: async (data) => toMember(await db.fundMember.create({ data: fromMember(data) })),
    update: async ({ id, ...data }) =>
      toMember(await db.fundMember.update({ where: { id }, data: fromMember(data) })),
    findById: async (id) => {
      const row = await db.fundMember.findUnique({ where: { id } });
      return row && toMember(row);
    },
    findByUser: async (fundId, userId) => {
      const row = await db.fundMember.findUnique({
        where: { fundId_userId: { fundId, userId } },
      });
      return row && toMember(row);
    },
    listActive: async (fundId, query) => {
      const where = { fundId, status: 'active' };
      const rows = await db.fundMember.findMany({
        where,
        orderBy: [{ joinedAt: 'asc' }, { id: 'asc' }],
        ...skip(query),
      });
      return { items: rows.map(toMember), total: await db.fundMember.count({ where }) };
    },
    countActiveAdministrators: (fundId) =>
      db.fundMember.count({ where: activeAdministrators(fundId) }),
    listActiveAdministrators: async (fundId) =>
      (await db.fundMember.findMany({ where: activeAdministrators(fundId) })).map(toMember),
    hasActiveMembership: async (userId) =>
      (await db.fundMember.count({ where: { userId, status: 'active' } })) > 0,
  };

  const invitations: InvitationRepository = {
    create: async (data) => {
      try {
        return toInvitation(await db.fundInvitation.create({ data: fromInvitation(data) }));
      } catch (error) {
        // La única restricción única de la tabla es el índice parcial de pendientes.
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === UNIQUE_VIOLATION
        ) {
          throw new DuplicatePendingInvitationError();
        }
        throw error;
      }
    },
    update: async ({ id, ...data }) =>
      toInvitation(await db.fundInvitation.update({ where: { id }, data: fromInvitation(data) })),
    findById: async (id) => {
      const row = await db.fundInvitation.findUnique({ where: { id } });
      return row && toInvitation(row);
    },
    list: async (scope, { status, ...query }) => {
      const where = { ...invitationWhere(scope), status };
      const rows = await db.fundInvitation.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        ...skip(query),
      });
      return { items: rows.map(toInvitation), total: await db.fundInvitation.count({ where }) };
    },
    expireOverdue: async (scope, now) => {
      await db.fundInvitation.updateMany({
        where: { ...invitationWhere(scope), status: 'pending', expiresAt: { lte: new Date(now) } },
        data: { status: 'expired' },
      });
    },
    hasPending: async (document, now) =>
      (await db.fundInvitation.count({
        where: { ...document, status: 'pending', expiresAt: { gt: new Date(now) } },
      })) > 0,
  };

  const audit: AuditRepository = {
    append: async ({ before, after, createdAt, ...event }) => {
      await db.auditEvent.create({
        data: {
          ...event,
          before: (before ?? undefined) as Prisma.InputJsonValue | undefined,
          after: (after ?? undefined) as Prisma.InputJsonValue | undefined,
          createdAt: new Date(createdAt),
        },
      });
    },
    hasActor: async (userId) => (await db.auditEvent.count({ where: { actorUserId: userId } })) > 0,
  };

  return { funds, members, invitations, audit };
}

export class PrismaFundStore implements FundStore {
  readonly funds: FundRepository;
  readonly members: MemberRepository;
  readonly invitations: InvitationRepository;
  readonly audit: AuditRepository;

  constructor(private readonly prisma: PrismaService) {
    ({
      funds: this.funds,
      members: this.members,
      invitations: this.invitations,
      audit: this.audit,
    } = repositories(prisma));
  }

  transaction<T>(fundId: string | null, work: (repos: FundRepositories) => Promise<T>): Promise<T> {
    return fundTransaction(this.prisma, fundId, work);
  }
}

/** `tx` permite que otro libro (006) escriba en la misma transacción. */
export function fundTransaction<T>(
  prisma: PrismaService,
  fundId: string | null,
  work: (repos: FundRepositories, tx: Client) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    // Serializa los cambios sobre un mismo fondo hasta confirmar (D4).
    if (fundId) await tx.$queryRaw`SELECT id FROM funds WHERE id = ${fundId}::uuid FOR UPDATE`;
    return work(repositories(tx), tx);
  }, TRANSACTION_OPTIONS);
}
