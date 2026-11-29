import { Inject, Injectable } from '@nestjs/common';
import { requireActiveMember } from '../funds/funds.membership';
import { FUND_STORE, type FundStore } from '../funds/funds.repository';
import type { Paged } from '../funds/funds.service';
import type { FundMember, PageQuery } from '../funds/funds.types';
import {
  MOVEMENTS_REPOSITORY,
  type MovementRecord,
  type MovementsRepository,
} from './movements.repository';
import { MOVEMENT_TYPES, type Movement, type MovementType } from './movements.types';

export interface MovementsQuery extends PageQuery {
  type?: MovementType;
  from?: string;
  to?: string;
}

/** Solo dos acciones de auditoría tienen otro nombre en el historial (D5). */
const RENAMED: Partial<Record<MovementType, string>> = {
  'member.roles_changed': 'member.updated',
  'withdrawal.requested': 'withdrawal.created',
};
const actionOf = (type: MovementType): string => RENAMED[type] ?? type;
const TYPE_BY_ACTION = new Map(MOVEMENT_TYPES.map((type) => [actionOf(type), type]));

const toMovement = ({ event, line }: MovementRecord): Movement => {
  const audited = event.after?.usdAmountMinor;
  return {
    id: event.id,
    // El filtro por acciones garantiza que el tipo existe.
    type: TYPE_BY_ACTION.get(event.action)!,
    actorId: event.actorUserId,
    occurredAt: event.createdAt,
    referenceId: event.entityId,
    summary: {
      usdAmountMinor: line?.usdAmountMinor ?? (typeof audited === 'number' ? audited : null),
      currency: line?.currency ?? null,
      // En este MVP toda línea del libro mayor es simulada.
      simulated: line ? true : null,
    },
  };
};

@Injectable()
export class MovementsService {
  constructor(
    @Inject(MOVEMENTS_REPOSITORY) private readonly movements: MovementsRepository,
    @Inject(FUND_STORE) private readonly funds: FundStore,
  ) {}

  /** Historial del fondo, filtrado por los permisos de quien lo pide (FR-004, FR-005). */
  async list(userId: string, fundId: string, query: MovementsQuery): Promise<Paged<Movement>> {
    const member = await requireActiveMember(this.funds.members, fundId, userId);
    const { page, limit, type, from, to } = query;
    const { items, total } = await this.movements.list(fundId, {
      page,
      limit,
      from,
      to,
      actions: (type ? [type] : MOVEMENT_TYPES).map(actionOf),
      ownedBy: await this.scope(member),
    });
    return {
      items: items.map(toMovement),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  /** `undefined` es el historial completo; si no, solo lo propio (D4, D7). */
  private async scope({ id, fundId, userId, roles, permissions }: FundMember) {
    if (permissions.canViewIndividualContributions || roles.includes('administrator')) {
      return undefined;
    }
    const withdrawals = await this.movements.ownedWithdrawalIds(fundId, userId);
    return { userId, entityIds: [id, ...withdrawals] };
  }
}
