import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { availableUsdMinor } from '../contributions/available-balance';
import {
  LEDGER_STORE,
  type LedgerRepositories,
  type LedgerStore,
} from '../contributions/ledger.repository';
import { ExchangeRatesService, type UsdQuoter } from '../exchange-rates/exchange-rates.service';
import type { Currency } from '../exchange-rates/exchange-rates.types';
import { requireActiveMember } from '../funds/funds.membership';
import { FUND_STORE, type FundStore, type MemberRepository } from '../funds/funds.repository';
import type { Paged } from '../funds/funds.service';
import type { FundMember, PageQuery } from '../funds/funds.types';
import { NotificationsService } from '../notifications/notifications.service';
import type { NotificationType } from '../notifications/notifications.types';
import type { WithdrawalRepository } from './withdrawals.repository';
import { canTransition } from './withdrawals.state';
import {
  REJECTION_REASON_MAX,
  REJECTION_REASON_MIN,
  type Withdrawal,
  type WithdrawalDecision,
  type WithdrawalStatus,
} from './withdrawals.types';

const WITHDRAWAL_NOT_FOUND = 'No existe una solicitud con el id indicado';
const NOT_ALLOWED = 'No tiene permiso para esta operación';
const SELF_APPROVAL = 'No puede aprobar ni desembolsar su propia solicitud';
const INSUFFICIENT = 'El saldo disponible del fondo no alcanza para este retiro';
const KEY_REUSED = 'La clave de idempotencia ya se usó en otra operación';
const BAD_TRANSITION = 'El estado actual de la solicitud no permite esta operación';

export interface NewWithdrawal {
  usdAmountMinor: number;
  deliveryCurrency: Currency;
}

export interface WithdrawalUpdate {
  status: WithdrawalDecision;
  reason?: string;
}

/** Equivalente mientras la solicitud está pendiente: no compromete la tasa (D1). */
export interface Estimate {
  deliveryAmountMinor: number;
  rate: string;
  sourceUpdatedAt: string;
  stale: boolean;
  estimated: true;
}

export type WithdrawalView = Omit<Withdrawal, 'idempotencyKey' | 'decidedBy'> & {
  estimate: Estimate | null;
};

export interface WithdrawalResult {
  withdrawal: WithdrawalView;
  /** La clave ya había registrado esta misma operación (D6). */
  replayed: boolean;
}

type Reader = { members: MemberRepository; withdrawals: WithdrawalRepository };

const estimateFor = (withdrawal: Withdrawal, quoter: UsdQuoter): Estimate => {
  const { convertedMinor, rate, sourceUpdatedAt, stale } = quoter(
    withdrawal.deliveryCurrency,
    withdrawal.usdAmountMinor,
  );
  return {
    deliveryAmountMinor: convertedMinor,
    rate,
    sourceUpdatedAt,
    stale,
    estimated: true,
  };
};

const toView = (withdrawal: Withdrawal, quoter: UsdQuoter | null): WithdrawalView => {
  // La clave de idempotencia y quién decidió no se exponen.
  const view: Omit<Withdrawal, 'idempotencyKey' | 'decidedBy'> & Partial<Withdrawal> = {
    ...withdrawal,
  };
  delete view.idempotencyKey;
  delete view.decidedBy;
  const pending = withdrawal.status === 'pending';
  return { ...view, estimate: pending && quoter ? estimateFor(withdrawal, quoter) : null };
};

@Injectable()
export class WithdrawalsService {
  constructor(
    @Inject(LEDGER_STORE) private readonly store: LedgerStore,
    @Inject(FUND_STORE) private readonly funds: FundStore,
    private readonly exchangeRates: ExchangeRatesService,
    private readonly notifications: NotificationsService,
  ) {}

  /** La solicitud reserva su equivalente en USD contra el saldo contable (D2). */
  async create(
    userId: string,
    fundId: string,
    idempotencyKey: string,
    { usdAmountMinor, deliveryCurrency }: NewWithdrawal,
  ): Promise<WithdrawalResult> {
    const key = idempotencyKey.toLowerCase();
    // El DTO ya lo valida por HTTP; la reserva no admite montos no positivos.
    if (!Number.isInteger(usdAmountMinor) || usdAmountMinor <= 0) {
      throw new UnprocessableEntityException('El monto debe ser un entero mayor que cero');
    }
    await this.requireRequester(this.funds.members, fundId, userId);

    const replay = async (found: Withdrawal): Promise<WithdrawalResult> => {
      const same =
        found.beneficiaryId === userId &&
        found.usdAmountMinor === usdAmountMinor &&
        found.deliveryCurrency === deliveryCurrency;
      if (!same) throw new ConflictException(KEY_REUSED);
      return { withdrawal: await this.view(found), replayed: true };
    };

    // Antes de cotizar: un reintento no depende de que haya tasas.
    const previous = await this.store.withdrawals.findByIdempotencyKey(fundId, key);
    if (previous) return replay(previous);

    // Fuera de la transacción: puede consultar la fuente externa. Sin tasa, `503`.
    const quoter = await this.exchangeRates.usdQuoter([deliveryCurrency]);

    const { found, replayed } = await this.store.transaction(fundId, async (repos) => {
      await this.requireRequester(repos.members, fundId, userId);
      const concurrent = await repos.withdrawals.findByIdempotencyKey(fundId, key);
      if (concurrent) return { found: concurrent, replayed: true };
      if (usdAmountMinor > (await availableUsdMinor(repos, fundId))) {
        throw new ConflictException(INSUFFICIENT);
      }

      const created = await repos.withdrawals.create({
        fundId,
        beneficiaryId: userId,
        usdAmountMinor,
        deliveryCurrency,
        deliveryAmountMinor: null,
        rateApplied: null,
        rateAsOf: null,
        status: 'pending',
        rejectionReason: null,
        simulated: false,
        idempotencyKey: key,
        createdAt: new Date().toISOString(),
        approvedAt: null,
        disbursedAt: null,
        decidedBy: null,
      });
      await this.record(repos, userId, created, null, created.createdAt);
      return { found: created, replayed: false };
    });

    if (replayed) return replay(found);
    await this.notify('withdrawal.requested', fundId, userId, async () =>
      (await this.funds.members.listActiveAdministrators(fundId)).map((member) => member.userId),
    );
    return { withdrawal: toView(found, quoter), replayed };
  }

  /** La beneficiaria ve las suyas; quien puede aprobar, todas (FR-008). */
  async list(
    userId: string,
    fundId: string,
    query: PageQuery & { status?: WithdrawalStatus },
  ): Promise<Paged<WithdrawalView>> {
    const member = await requireActiveMember(this.funds.members, fundId, userId);
    const beneficiaryId = member.permissions.canApproveWithdrawal ? undefined : userId;
    const { items, total } = await this.store.withdrawals.list(fundId, {
      ...query,
      beneficiaryId,
    });
    const { page, limit } = query;
    return {
      items: await this.views(items),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async get(userId: string, fundId: string, withdrawalId: string): Promise<WithdrawalView> {
    const { withdrawal } = await this.findVisible(this.reader(), userId, fundId, withdrawalId);
    return this.view(withdrawal);
  }

  /** Aprueba, rechaza o cancela una solicitud pendiente (FR-004, FR-007). */
  async update(
    userId: string,
    fundId: string,
    withdrawalId: string,
    { status, reason }: WithdrawalUpdate,
  ): Promise<WithdrawalView> {
    const rejectionReason = status === 'rejected' ? this.requireReason(reason) : null;
    const check = async (repos: Reader) => {
      const found = await this.findVisible(repos, userId, fundId, withdrawalId);
      this.ensureCanDecide(found.member, found.withdrawal, status);
      this.ensureTransition(found.withdrawal, status);
      return found.withdrawal;
    };

    // La tasa se pide antes de abrir la transacción, que revalida todo.
    const fixed = status === 'approved' ? await this.fixRate(await check(this.reader())) : null;

    const updated = await this.store.transaction(fundId, async (repos) => {
      const current = await check(repos);
      const now = new Date().toISOString();
      const next: Withdrawal = {
        ...current,
        ...fixed,
        status,
        rejectionReason,
        approvedAt: status === 'approved' ? now : null,
        decidedBy: status === 'cancelled' ? null : userId,
      };
      await this.apply(repos, userId, next, current, now);
      return next;
    });
    // Cancela la propia beneficiaria: no hay a quién avisar.
    if (status !== 'cancelled') {
      await this.notifyBeneficiary(`withdrawal.${status}`, userId, updated);
    }
    return this.view(updated);
  }

  /** Solo aquí baja el saldo contable, y siempre simulado (FR-006, D3). */
  async disburse(
    userId: string,
    fundId: string,
    withdrawalId: string,
    idempotencyKey: string,
  ): Promise<WithdrawalResult> {
    const key = idempotencyKey.toLowerCase();
    const result = await this.store.transaction(fundId, async (repos) => {
      const { member, withdrawal } = await this.findVisible(repos, userId, fundId, withdrawalId);
      this.ensureCanDecide(member, withdrawal, 'disbursed');

      const line = await repos.ledger.findByIdempotencyKey(fundId, key);
      if (line) {
        const { referenceType, referenceId } = line.entry;
        if (referenceType !== 'withdrawal' || referenceId !== withdrawal.id) {
          throw new ConflictException(KEY_REUSED);
        }
        return { withdrawal: toView(withdrawal, null), replayed: true };
      }
      this.ensureTransition(withdrawal, 'disbursed');

      const now = new Date().toISOString();
      const inUsd = withdrawal.deliveryCurrency === 'USD';
      await repos.ledger.append({
        fundId,
        direction: 'DEBIT',
        // La base exige monto y tasa en toda solicitud aprobada.
        amountMinor: withdrawal.deliveryAmountMinor!,
        currency: withdrawal.deliveryCurrency,
        usdAmountMinor: withdrawal.usdAmountMinor,
        rateApplied: inUsd ? null : withdrawal.rateApplied,
        rateAsOf: inUsd ? null : withdrawal.rateAsOf,
        source: 'SIMULATED',
        referenceType: 'withdrawal',
        referenceId: withdrawal.id,
        actorUserId: userId,
        idempotencyKey: key,
        note: null,
        createdAt: now,
      });
      const next: Withdrawal = {
        ...withdrawal,
        status: 'disbursed',
        simulated: true,
        disbursedAt: now,
      };
      await this.apply(repos, userId, next, withdrawal, now);
      return { withdrawal: toView(next, null), replayed: false };
    });
    if (!result.replayed) {
      await this.notifyBeneficiary('withdrawal.disbursed', userId, result.withdrawal);
    }
    return result;
  }

  /** Siempre después de confirmar la operación (008, D3). */
  private notify(
    type: NotificationType,
    fundId: string,
    actorId: string,
    recipients: () => Promise<string[]>,
  ): Promise<void> {
    return this.notifications.notify({ type, fundId, actorId, recipients });
  }

  private notifyBeneficiary(
    type: NotificationType,
    actorId: string,
    { fundId, beneficiaryId }: Pick<Withdrawal, 'fundId' | 'beneficiaryId'>,
  ): Promise<void> {
    return this.notify(type, fundId, actorId, async () => [beneficiaryId]);
  }

  private reader(): Reader {
    return { members: this.funds.members, withdrawals: this.store.withdrawals };
  }

  private async fixRate({
    deliveryCurrency,
    usdAmountMinor,
  }: Withdrawal): Promise<Pick<Withdrawal, 'deliveryAmountMinor' | 'rateApplied' | 'rateAsOf'>> {
    const quoter = await this.exchangeRates.usdQuoter([deliveryCurrency]);
    const { convertedMinor, rate, sourceUpdatedAt } = quoter(deliveryCurrency, usdAmountMinor);
    return {
      deliveryAmountMinor: convertedMinor,
      rateApplied: rate,
      // En USD no hay captura que citar.
      rateAsOf: deliveryCurrency === 'USD' ? null : sourceUpdatedAt,
    };
  }

  private async view(withdrawal: Withdrawal): Promise<WithdrawalView> {
    return (await this.views([withdrawal]))[0];
  }

  /** Una sola lectura de tasas para toda la lista; si no hay, la estimación queda nula. */
  private async views(withdrawals: Withdrawal[]): Promise<WithdrawalView[]> {
    const currencies = withdrawals
      .filter((withdrawal) => withdrawal.status === 'pending')
      .map((withdrawal) => withdrawal.deliveryCurrency);
    const quoter = currencies.length
      ? await this.exchangeRates.usdQuoter(currencies).catch(() => null)
      : null;
    return withdrawals.map((withdrawal) => toView(withdrawal, quoter));
  }

  /** A quien no puede ver la solicitud se le responde como si no existiera (FR-008). */
  private async findVisible(
    { members, withdrawals }: Reader,
    userId: string,
    fundId: string,
    withdrawalId: string,
  ): Promise<{ member: FundMember; withdrawal: Withdrawal }> {
    const member = await requireActiveMember(members, fundId, userId);
    const withdrawal = await withdrawals.findById(fundId, withdrawalId.toLowerCase());
    const visible =
      withdrawal &&
      (withdrawal.beneficiaryId === userId || member.permissions.canApproveWithdrawal);
    if (!visible) throw new NotFoundException(WITHDRAWAL_NOT_FOUND);
    return { member, withdrawal };
  }

  /** Cancela la beneficiaria; lo demás, quien puede aprobar, y nunca aprueba lo propio (D5). */
  private ensureCanDecide(
    { userId, permissions }: FundMember,
    { beneficiaryId }: Withdrawal,
    target: WithdrawalStatus,
  ): void {
    const own = beneficiaryId === userId;
    if (target === 'cancelled') {
      if (!own) throw new ForbiddenException(NOT_ALLOWED);
      return;
    }
    if (!permissions.canApproveWithdrawal) throw new ForbiddenException(NOT_ALLOWED);
    if (own && target !== 'rejected') throw new ForbiddenException(SELF_APPROVAL);
  }

  private ensureTransition({ status }: Withdrawal, target: WithdrawalStatus): void {
    if (!canTransition(status, target)) throw new ConflictException(BAD_TRANSITION);
  }

  /** Cambio de estado condicional más su registro en el historial (D4, NFR-002). */
  private async apply(
    repos: LedgerRepositories,
    userId: string,
    next: Withdrawal,
    previous: Withdrawal,
    now: string,
  ): Promise<void> {
    if (!(await repos.withdrawals.transition(next, previous.status))) {
      throw new ConflictException(BAD_TRANSITION);
    }
    await this.record(repos, userId, next, previous, now);
  }

  private requireReason(reason: string | undefined): string {
    const text = reason?.trim() ?? '';
    if (text.length < REJECTION_REASON_MIN || text.length > REJECTION_REASON_MAX) {
      const message = `Obligatorio al rechazar: de ${REJECTION_REASON_MIN} a ${REJECTION_REASON_MAX} caracteres`;
      throw new UnprocessableEntityException({
        message: 'La petición contiene campos inválidos',
        errors: [{ field: 'reason', message }],
      });
    }
    return text;
  }

  private async requireRequester(
    members: MemberRepository,
    fundId: string,
    userId: string,
  ): Promise<void> {
    const member = await requireActiveMember(members, fundId, userId);
    if (!member.permissions.canRequestWithdrawal) throw new ForbiddenException(NOT_ALLOWED);
  }

  private record(
    { audit }: LedgerRepositories,
    actorUserId: string,
    next: Withdrawal,
    previous: Withdrawal | null,
    createdAt: string,
  ): Promise<void> {
    const { id, fundId, status, usdAmountMinor, rejectionReason } = next;
    return audit.append({
      actorUserId,
      fundId,
      action: `withdrawal.${previous ? status : 'created'}`,
      entity: 'withdrawal',
      entityId: id,
      before: previous && { status: previous.status },
      after: { status, usdAmountMinor, ...(rejectionReason && { reason: rejectionReason }) },
      createdAt,
    });
  }
}
