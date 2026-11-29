import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { ExchangeRatesService } from '../exchange-rates/exchange-rates.service';
import type { Currency } from '../exchange-rates/exchange-rates.types';
import { requireActiveMember } from '../funds/funds.membership';
import { FUND_STORE, type FundStore } from '../funds/funds.repository';
import type { Paged } from '../funds/funds.service';
import type { FundMember, PageQuery } from '../funds/funds.types';
import { availableUsdMinor } from './available-balance';
import { LEDGER_STORE, type LedgerRepositories, type LedgerStore } from './ledger.repository';
import type { ContributionLines, LedgerEntry } from './ledger.types';

const CONTRIBUTION_NOT_FOUND = 'No existe un aporte con el id indicado';
const NOT_ALLOWED = 'No tiene permiso para esta operación';
const KEY_REUSED = 'La clave de idempotencia ya se usó con otro aporte';
const ALREADY_REVERSED = 'El aporte ya está anulado';
const FUNDS_COMMITTED =
  'El saldo disponible no cubre la anulación: hay retiros reservados o desembolsados';

export interface NewContribution {
  amountMinor: number;
  currency: Currency;
  note?: string;
}

export interface Contribution {
  id: string;
  fundId: string;
  contributorId: string;
  amountMinor: number;
  currency: Currency;
  usdAmountMinor: number;
  rateApplied: string | null;
  rateAsOf: string | null;
  status: 'valid' | 'reversed';
  source: 'SIMULATED';
  note: string | null;
  createdAt: string;
}

export interface Reversal {
  id: string;
  contributionId: string;
  usdAmountMinor: number;
  reason: string;
  createdAt: string;
}

export interface Balances {
  accountingUsdMinor: number;
  reference: {
    currency: Currency;
    amountMinor: number;
    rate: string;
    sourceUpdatedAt: string;
    stale: boolean;
    estimated: true;
  } | null;
}

const toContribution = ({ entry, reversal }: ContributionLines): Contribution => ({
  id: entry.referenceId,
  fundId: entry.fundId,
  contributorId: entry.actorUserId,
  amountMinor: entry.amountMinor,
  currency: entry.currency,
  usdAmountMinor: entry.usdAmountMinor,
  rateApplied: entry.rateApplied,
  rateAsOf: entry.rateAsOf,
  status: reversal ? 'reversed' : 'valid',
  source: entry.source,
  note: entry.note,
  createdAt: entry.createdAt,
});

@Injectable()
export class ContributionsService {
  constructor(
    @Inject(LEDGER_STORE) private readonly store: LedgerStore,
    @Inject(FUND_STORE) private readonly funds: FundStore,
    private readonly exchangeRates: ExchangeRatesService,
  ) {}

  /** `replayed` indica que la clave ya había registrado este mismo aporte (D4). */
  async create(
    userId: string,
    fundId: string,
    idempotencyKey: string,
    input: NewContribution,
  ): Promise<{ contribution: Contribution; replayed: boolean }> {
    const { amountMinor, currency } = input;
    const note = input.note?.trim() || null;
    const key = idempotencyKey.toLowerCase();
    // El DTO ya lo valida por HTTP; el libro mayor no admite montos no positivos.
    if (!Number.isInteger(amountMinor) || amountMinor <= 0) {
      throw new UnprocessableEntityException('El monto debe ser un entero mayor que cero');
    }
    await this.requireContributor(this.funds, fundId, userId);

    const replay = (lines: ContributionLines) => {
      const { entry } = lines;
      const same =
        entry.referenceType === 'contribution' &&
        entry.actorUserId === userId &&
        entry.amountMinor === amountMinor &&
        entry.currency === currency &&
        entry.note === note;
      if (!same) throw new ConflictException(KEY_REUSED);
      return { contribution: toContribution(lines), replayed: true };
    };

    // Antes de convertir: un reintento no depende de que haya tasas.
    const previous = await this.store.ledger.findByIdempotencyKey(fundId, key);
    if (previous) return replay(previous);

    // Fuera de la transacción: puede consultar la fuente externa.
    const conversion = await this.toUsd(amountMinor, currency);

    return this.store.transaction(fundId, async (repos) => {
      await this.requireContributor(repos, fundId, userId);
      const concurrent = await repos.ledger.findByIdempotencyKey(fundId, key);
      if (concurrent) return replay(concurrent);

      const entry = await repos.ledger.append({
        ...conversion,
        fundId,
        direction: 'CREDIT',
        amountMinor,
        currency,
        source: 'SIMULATED',
        referenceType: 'contribution',
        referenceId: randomUUID(),
        actorUserId: userId,
        idempotencyKey: key,
        note,
        createdAt: new Date().toISOString(),
      });
      await this.record(repos, 'contribution.created', entry, {
        amountMinor,
        currency,
        usdAmountMinor: entry.usdAmountMinor,
      });
      return { contribution: toContribution({ entry, reversal: null }), replayed: false };
    });
  }

  /** Cada integrante ve los suyos; con permiso de consulta individual, todos (FR-006). */
  async list(userId: string, fundId: string, query: PageQuery): Promise<Paged<Contribution>> {
    const member = await requireActiveMember(this.funds.members, fundId, userId);
    const contributorId = member.permissions.canViewIndividualContributions ? undefined : userId;
    const { items, total } = await this.store.ledger.listContributions(fundId, {
      ...query,
      contributorId,
    });
    const { page, limit } = query;
    return {
      items: items.map(toContribution),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  /** Contraentrada: el aporte original no cambia (FR-005, D5). Solo su aportante. */
  async reverse(
    userId: string,
    fundId: string,
    contributionId: string,
    reason: string,
  ): Promise<Reversal> {
    const note = reason.trim();
    return this.store.transaction(fundId, async (repos) => {
      const member = await requireActiveMember(repos.members, fundId, userId);
      const found = await repos.ledger.findContribution(fundId, contributionId.toLowerCase());
      if (!found) throw new NotFoundException(CONTRIBUTION_NOT_FOUND);
      this.ensureOwner(member, found.entry);
      if (found.reversal) throw new ConflictException(ALREADY_REVERSED);
      // Anular no puede dejar en negativo lo que ya está comprometido (007, SC-002).
      if (found.entry.usdAmountMinor > (await availableUsdMinor(repos, fundId))) {
        throw new ConflictException(FUNDS_COMMITTED);
      }

      // Sin el `id`: la contraentrada es una línea nueva.
      const original: Omit<LedgerEntry, 'id'> & { id?: string } = { ...found.entry };
      delete original.id;
      const entry = await repos.ledger.append({
        ...original,
        direction: 'DEBIT',
        referenceType: 'reversal',
        idempotencyKey: null,
        note,
        createdAt: new Date().toISOString(),
      });
      await this.record(repos, 'contribution.reversed', entry, {
        reason: note,
        usdAmountMinor: entry.usdAmountMinor,
      });
      return {
        id: entry.id,
        contributionId: entry.referenceId,
        usdAmountMinor: entry.usdAmountMinor,
        reason: note,
        createdAt: entry.createdAt,
      };
    });
  }

  /** El contable es la verdad; el de referencia es una estimación aparte (FR-003, FR-004). */
  async balances(userId: string, fundId: string, currency?: Currency): Promise<Balances> {
    await requireActiveMember(this.funds.members, fundId, userId);
    const accountingUsdMinor = await this.store.ledger.balanceUsdMinor(fundId);
    if (!currency) return { accountingUsdMinor, reference: null };

    const { convertedMinor, rate, sourceUpdatedAt, stale } = await this.exchangeRates.convert({
      from: 'USD',
      to: currency,
      amountMinor: accountingUsdMinor,
    });
    return {
      accountingUsdMinor,
      reference: {
        currency,
        amountMinor: convertedMinor,
        rate,
        sourceUpdatedAt,
        stale,
        estimated: true,
      },
    };
  }

  private async toUsd(
    amountMinor: number,
    currency: Currency,
  ): Promise<Pick<LedgerEntry, 'usdAmountMinor' | 'rateApplied' | 'rateAsOf'>> {
    if (currency === 'USD') {
      return { usdAmountMinor: amountMinor, rateApplied: null, rateAsOf: null };
    }
    const { usdMinor, unitsPerUsd, sourceUpdatedAt } = await this.exchangeRates.toUsd(
      currency,
      amountMinor,
    );
    if (usdMinor <= 0) {
      throw new UnprocessableEntityException({
        message: 'La petición contiene campos inválidos',
        errors: [{ field: 'amountMinor', message: 'Equivale a menos de un centavo de USD' }],
      });
    }
    return { usdAmountMinor: usdMinor, rateApplied: unitsPerUsd, rateAsOf: sourceUpdatedAt };
  }

  private async requireContributor(
    repos: Pick<LedgerRepositories, 'members'>,
    fundId: string,
    userId: string,
  ): Promise<void> {
    const member = await requireActiveMember(repos.members, fundId, userId);
    if (!member.permissions.canContribute) throw new ForbiddenException(NOT_ALLOWED);
  }

  /** A quien no puede ver el aporte se le responde como si no existiera (FR-006). */
  private ensureOwner({ userId, permissions }: FundMember, { actorUserId }: LedgerEntry): void {
    if (actorUserId === userId) return;
    if (permissions.canViewIndividualContributions) throw new ForbiddenException(NOT_ALLOWED);
    throw new NotFoundException(CONTRIBUTION_NOT_FOUND);
  }

  private record(
    { audit }: LedgerRepositories,
    action: string,
    { actorUserId, fundId, referenceId, createdAt }: LedgerEntry,
    after: Record<string, unknown>,
  ): Promise<void> {
    return audit.append({
      actorUserId,
      fundId,
      action,
      entity: 'contribution',
      entityId: referenceId,
      before: null,
      after,
      createdAt,
    });
  }
}
