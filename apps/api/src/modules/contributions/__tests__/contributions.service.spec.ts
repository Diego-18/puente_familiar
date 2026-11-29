import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { RateSourceError } from '../../exchange-rates/open-er-api.client';
import { PAGE, setup } from './fixtures';

describe('ContributionsService', () => {
  let ctx: ReturnType<typeof setup>;
  let carlos: string;
  let maria: string;

  beforeEach(async () => {
    ctx = setup();
    carlos = await ctx.addMember(['contributor']);
    maria = await ctx.addMember(['administrator']);
  });

  const balance = async () => (await ctx.service.balances(maria, ctx.fundId)).accountingUsdMinor;
  const idsSeenBy = async (userId: string) =>
    (await ctx.service.list(userId, ctx.fundId, PAGE)).items.map((item) => item.id);

  describe('registrar un aporte', () => {
    it('FR-001: guarda fondo, aportante, monto, moneda, fecha y nota', async () => {
      const contribution = await ctx.contribute(carlos, { note: 'Mensualidad' });

      expect(contribution).toEqual({
        id: expect.any(String),
        fundId: ctx.fundId,
        contributorId: carlos,
        amountMinor: 30_000,
        currency: 'USD',
        usdAmountMinor: 30_000,
        rateApplied: null,
        rateAsOf: null,
        status: 'valid',
        source: 'SIMULATED',
        note: 'Mensualidad',
        createdAt: expect.any(String),
      });
    });

    it('FR-002: un aporte en USD no consulta tasas', async () => {
      await ctx.contribute(carlos);

      expect(ctx.fetchLatest).not.toHaveBeenCalled();
    });

    it('FR-002: en EUR guarda el original, el equivalente en USD y la tasa con su fecha', async () => {
      const contribution = await ctx.contribute(carlos, { amountMinor: 8_000, currency: 'EUR' });

      expect(contribution).toMatchObject({
        amountMinor: 8_000,
        currency: 'EUR',
        usdAmountMinor: 10_000,
        rateApplied: '0.80000000',
        rateAsOf: '2026-11-28T00:02:31.000Z',
      });
    });

    it.each([0, -1])('rechaza el monto %s → 422', async (amountMinor) => {
      await expect(ctx.contribute(carlos, { amountMinor })).rejects.toBeInstanceOf(
        UnprocessableEntityException,
      );
      await expect(balance()).resolves.toBe(0);
    });

    it('rechaza un monto que equivale a menos de un centavo de USD → 422', async () => {
      await expect(ctx.contribute(carlos, { amountMinor: 1, currency: 'COP' })).rejects.toThrow(
        UnprocessableEntityException,
      );
      await expect(balance()).resolves.toBe(0);
    });

    it('sin ninguna tasa disponible no registra nada → 503', async () => {
      ctx.fetchLatest.mockRejectedValue(new RateSourceError('caída'));

      await expect(ctx.contribute(carlos, { currency: 'EUR' })).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
      await expect(balance()).resolves.toBe(0);
    });

    it('rechaza a un integrante sin permiso de aportar → 403', async () => {
      await expect(ctx.contribute(maria)).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('no revela el fondo a quien no es integrante → 404', async () => {
      await expect(ctx.contribute(randomUUID())).rejects.toBeInstanceOf(NotFoundException);
    });

    it('NFR-002: deja el evento en la auditoría', async () => {
      const contribution = await ctx.contribute(carlos);

      expect(ctx.funds.auditLog).toEqual([
        expect.objectContaining({
          action: 'contribution.created',
          entity: 'contribution',
          entityId: contribution.id,
          actorUserId: carlos,
          fundId: ctx.fundId,
        }),
      ]);
    });
  });

  describe('idempotencia (D4)', () => {
    const key = randomUUID();
    const input = { amountMinor: 30_000, currency: 'USD' as const };

    it('la misma clave y el mismo cuerpo devuelven el original sin duplicar', async () => {
      const first = await ctx.service.create(carlos, ctx.fundId, key, input);
      const second = await ctx.service.create(carlos, ctx.fundId, key.toUpperCase(), input);

      expect(first.replayed).toBe(false);
      expect(second).toEqual({ replayed: true, contribution: first.contribution });
      await expect(balance()).resolves.toBe(30_000);
      expect(ctx.funds.auditLog).toHaveLength(1);
    });

    it('responde el original aunque ya no haya tasas', async () => {
      const eur = { amountMinor: 8_000, currency: 'EUR' as const };
      const first = await ctx.service.create(carlos, ctx.fundId, key, eur);
      ctx.fetchLatest.mockRejectedValue(new RateSourceError('caída'));

      const second = await ctx.service.create(carlos, ctx.fundId, key, eur);

      expect(second.contribution).toEqual(first.contribution);
    });

    it.each([
      ['otro monto', { ...input, amountMinor: 1_000 }],
      ['otra moneda', { ...input, currency: 'EUR' as const }],
      ['otra nota', { ...input, note: 'distinta' }],
    ])('la misma clave con %s → 409', async (_case, other) => {
      await ctx.service.create(carlos, ctx.fundId, key, input);

      await expect(ctx.service.create(carlos, ctx.fundId, key, other)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('otra persona no obtiene el aporte ajeno repitiendo la clave → 409', async () => {
      const andrea = await ctx.addMember(['contributor']);
      await ctx.service.create(carlos, ctx.fundId, key, input);

      await expect(ctx.service.create(andrea, ctx.fundId, key, input)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('dos envíos simultáneos con la misma clave registran un solo aporte', async () => {
      const results = await Promise.all([
        ctx.service.create(carlos, ctx.fundId, key, input),
        ctx.service.create(carlos, ctx.fundId, key, input),
      ]);

      expect(results.map((result) => result.replayed).sort()).toEqual([false, true]);
      await expect(balance()).resolves.toBe(30_000);
    });
  });

  describe('anulación (FR-005)', () => {
    it('baja el saldo con una contraentrada y no edita el aporte original', async () => {
      const original = await ctx.contribute(carlos, { amountMinor: 8_000, currency: 'EUR' });

      const reversal = await ctx.service.reverse(carlos, ctx.fundId, original.id, 'Monto errado');

      expect(reversal).toEqual({
        id: expect.any(String),
        contributionId: original.id,
        usdAmountMinor: 10_000,
        reason: 'Monto errado',
        createdAt: expect.any(String),
      });
      await expect(balance()).resolves.toBe(0);
      const { items } = await ctx.service.list(carlos, ctx.fundId, PAGE);
      expect(items).toEqual([{ ...original, status: 'reversed' }]);
      expect(ctx.funds.auditLog.map((event) => event.action)).toEqual([
        'contribution.created',
        'contribution.reversed',
      ]);
    });

    it('una segunda anulación → 409', async () => {
      const { id } = await ctx.contribute(carlos);
      await ctx.service.reverse(carlos, ctx.fundId, id, 'Primera');

      await expect(ctx.service.reverse(carlos, ctx.fundId, id, 'Segunda')).rejects.toBeInstanceOf(
        ConflictException,
      );
      await expect(balance()).resolves.toBe(0);
    });

    it('dos anulaciones simultáneas: solo una se registra (R2)', async () => {
      const { id } = await ctx.contribute(carlos);
      await ctx.contribute(carlos);

      const results = await Promise.allSettled([
        ctx.service.reverse(carlos, ctx.fundId, id, 'Una'),
        ctx.service.reverse(carlos, ctx.fundId, id, 'Otra'),
      ]);

      expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
      await expect(balance()).resolves.toBe(30_000);
    });

    it('quien consulta los aportes ajenos no puede anularlos → 403', async () => {
      const { id } = await ctx.contribute(carlos);

      await expect(ctx.service.reverse(maria, ctx.fundId, id, 'Ajena')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('a quien no puede verlo le responde como si no existiera → 404', async () => {
      const andrea = await ctx.addMember(['contributor']);
      const { id } = await ctx.contribute(carlos);

      await expect(ctx.service.reverse(andrea, ctx.fundId, id, 'Ajena')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('un aporte de otro fondo no se puede anular → 404', async () => {
      const otherFund = randomUUID();
      const andrea = await ctx.addMember(['administrator'], otherFund);
      const { id } = await ctx.contribute(carlos);

      await expect(ctx.service.reverse(andrea, otherFund, id, 'Ajena')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('visibilidad (FR-006)', () => {
    it('cada integrante ve los suyos; con permiso de consulta, todos', async () => {
      const andrea = await ctx.addMember(['contributor']);
      const own = await ctx.contribute(carlos);
      const other = await ctx.contribute(andrea);

      await expect(idsSeenBy(carlos)).resolves.toEqual([own.id]);
      await expect(idsSeenBy(andrea)).resolves.toEqual([other.id]);
      expect((await idsSeenBy(maria)).sort()).toEqual([own.id, other.id].sort());
    });

    it('pagina los aportes visibles', async () => {
      await ctx.contribute(carlos);
      await ctx.contribute(carlos);

      const page = await ctx.service.list(carlos, ctx.fundId, { page: 2, limit: 1 });

      expect(page.items).toHaveLength(1);
      expect(page.meta).toEqual({ page: 2, limit: 1, total: 2, totalPages: 2 });
    });

    it('no lista nada a quien no es integrante → 404', async () => {
      await expect(ctx.service.list(randomUUID(), ctx.fundId, PAGE)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
