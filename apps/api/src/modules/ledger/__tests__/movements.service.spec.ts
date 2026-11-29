import { NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { setup as setupWithdrawals, PAGE } from '../../withdrawals/__tests__/fixtures';
import { InMemoryMovementsRepository } from '../in-memory-movements.repository';
import { MovementsService, type MovementsQuery } from '../movements.service';

/** Fondo con un aporte de Carlos y reloj controlado, para fijar el orden por fecha. */
async function setup() {
  jest.useFakeTimers({ now: new Date('2026-11-01T10:00:00.000Z') });
  const base = await setupWithdrawals();
  const movements = new MovementsService(
    new InMemoryMovementsRepository(base.funds, base.ledger),
    base.funds,
  );
  const tick = () => jest.advanceTimersByTime(60_000);

  /** Solicitud de Andrea, aprobada y desembolsada por María, un minuto entre pasos. */
  const disbursed = async () => {
    tick();
    const { id } = await base.request();
    tick();
    await base.decide(id, 'approved');
    tick();
    await base.disburse(id);
    return id;
  };

  const list = (userId: string, query: Partial<MovementsQuery> = {}) =>
    movements.list(userId, base.fundId, { ...PAGE, ...query });

  /** Evento sobre una membresía, como los que escribe `004`. */
  const memberEvent = (entityId: string, after: Record<string, unknown> | null = null) =>
    base.funds.audit.append({
      actorUserId: base.maria,
      fundId: base.fundId,
      action: 'member.updated',
      entity: 'member',
      entityId,
      before: null,
      after,
      createdAt: new Date().toISOString(),
    });

  return { ...base, movements, tick, disbursed, list, memberEvent };
}

describe('MovementsService', () => {
  let ctx: Awaited<ReturnType<typeof setup>>;

  beforeEach(async () => {
    ctx = await setup();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('historial (FR-001, FR-002; D1, D5, D6)', () => {
    it('lista cada operación una sola vez, de la más reciente a la más antigua', async () => {
      const withdrawalId = await ctx.disbursed();

      const { items, meta } = await ctx.list(ctx.maria);

      expect(items.map((item) => item.type)).toEqual([
        'withdrawal.disbursed',
        'withdrawal.approved',
        'withdrawal.requested',
        'contribution.created',
      ]);
      expect(meta).toEqual({ page: 1, limit: 20, total: 4, totalPages: 1 });
      expect(items[0]).toEqual({
        id: expect.any(String),
        type: 'withdrawal.disbursed',
        actorId: ctx.maria,
        occurredAt: '2026-11-01T10:03:00.000Z',
        referenceId: withdrawalId,
        summary: { usdAmountMinor: 10_000, currency: 'COP', simulated: true },
      });
    });

    it('completa el resumen con el libro mayor y deja en nulo lo que no movió dinero', async () => {
      await ctx.disbursed();

      const { items } = await ctx.list(ctx.maria);

      expect(items[2].summary).toEqual({
        usdAmountMinor: 10_000,
        currency: null,
        simulated: null,
      });
      expect(items[3]).toMatchObject({
        referenceId: ctx.contribution.id,
        actorId: ctx.carlos,
        summary: { usdAmountMinor: 30_000, currency: 'USD', simulated: true },
      });
    });

    it('registra la anulación de un aporte como movimiento propio', async () => {
      ctx.tick();
      await ctx.ledgerService.reverse(ctx.carlos, ctx.fundId, ctx.contribution.id, 'Monto errado');

      const { items } = await ctx.list(ctx.maria);

      expect(items[0]).toMatchObject({
        type: 'contribution.reversed',
        referenceId: ctx.contribution.id,
        summary: { usdAmountMinor: 30_000, currency: 'USD', simulated: true },
      });
    });

    it('traduce los nombres de auditoría y nunca expone el documento', async () => {
      ctx.tick();
      await ctx.memberEvent(randomUUID(), { document: 'CO CC ***456' });

      const [movement] = (await ctx.list(ctx.maria)).items;

      expect(movement.type).toBe('member.roles_changed');
      expect(movement.summary).toEqual({ usdAmountMinor: null, currency: null, simulated: null });
      expect(JSON.stringify(movement)).not.toContain('456');
    });

    it('no mezcla movimientos de otros fondos', async () => {
      const otherFund = randomUUID();
      const outsider = await ctx.addMember(['administrator'], otherFund);

      await expect(ctx.movements.list(outsider, otherFund, PAGE)).resolves.toMatchObject({
        items: [],
      });
    });
  });

  describe('filtros y paginación (FR-004)', () => {
    it('filtra por tipo, también cuando el nombre de auditoría difiere', async () => {
      await ctx.disbursed();

      const { items, meta } = await ctx.list(ctx.maria, { type: 'withdrawal.requested' });

      expect(items.map((item) => item.type)).toEqual(['withdrawal.requested']);
      expect(meta.total).toBe(1);
    });

    it('filtra por rango de fechas, con los extremos incluidos', async () => {
      await ctx.disbursed();

      const { items } = await ctx.list(ctx.maria, {
        from: '2026-11-01T10:01:00.000Z',
        to: '2026-11-01T05:02:00.000-05:00',
      });

      expect(items.map((item) => item.type)).toEqual([
        'withdrawal.approved',
        'withdrawal.requested',
      ]);
    });

    it('pagina el resultado', async () => {
      await ctx.disbursed();

      const { items, meta } = await ctx.list(ctx.maria, { page: 2, limit: 3 });

      expect(items.map((item) => item.type)).toEqual(['contribution.created']);
      expect(meta).toEqual({ page: 2, limit: 3, total: 4, totalPages: 2 });
    });
  });

  describe('permisos (FR-005; D4, D7)', () => {
    const memberOf = async (userId: string) =>
      (await ctx.funds.members.findByUser(ctx.fundId, userId))!;
    const setViewIndividual = async (userId: string, value: boolean) => {
      const member = await memberOf(userId);
      await ctx.funds.members.update({
        ...member,
        permissions: { ...member.permissions, canViewIndividualContributions: value },
      });
    };

    it('la beneficiaria ve lo de sus solicitudes, aunque lo haga otra persona', async () => {
      await ctx.disbursed();

      const { items, meta } = await ctx.list(ctx.andrea);

      expect(items.map((item) => item.type)).toEqual([
        'withdrawal.disbursed',
        'withdrawal.approved',
        'withdrawal.requested',
      ]);
      expect(meta.total).toBe(3);
    });

    it('un aportante sin permiso solo ve sus aportes', async () => {
      await ctx.disbursed();

      const { items } = await ctx.list(ctx.carlos);

      expect(items.map((item) => item.type)).toEqual(['contribution.created']);
    });

    it('ve los cambios sobre su propia membresía', async () => {
      const { id } = await memberOf(ctx.carlos);
      ctx.tick();
      await ctx.memberEvent(id);

      const { items } = await ctx.list(ctx.carlos);

      expect(items[0].type).toBe('member.roles_changed');
    });

    it('con permiso de consulta individual ve todos', async () => {
      await ctx.disbursed();
      await setViewIndividual(ctx.carlos, true);

      expect((await ctx.list(ctx.carlos)).meta.total).toBe(4);
    });

    it('como administradora ve todos aunque no tenga el permiso individual', async () => {
      await ctx.disbursed();
      await setViewIndividual(ctx.maria, false);

      expect((await ctx.list(ctx.maria)).meta.total).toBe(4);
    });

    it('sin membresía activa responde 404', async () => {
      await expect(ctx.list(randomUUID())).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
