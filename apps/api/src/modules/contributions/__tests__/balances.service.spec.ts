import { NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { RateSourceError } from '../../exchange-rates/open-er-api.client';
import { setup } from './fixtures';

describe('ContributionsService: saldos', () => {
  let ctx: ReturnType<typeof setup>;
  let carlos: string;
  let andrea: string;

  beforeEach(async () => {
    ctx = setup();
    carlos = await ctx.addMember(['contributor']);
    andrea = await ctx.addMember(['beneficiary']);
  });

  it('FR-007: el saldo contable es la suma de los aportes válidos en USD', async () => {
    await ctx.contribute(carlos);
    await ctx.contribute(carlos, { amountMinor: 8_000, currency: 'EUR' });
    const wrong = await ctx.contribute(carlos, { amountMinor: 5_000 });
    await ctx.service.reverse(carlos, ctx.fundId, wrong.id, 'Duplicado');

    await expect(ctx.service.balances(andrea, ctx.fundId)).resolves.toEqual({
      accountingUsdMinor: 40_000,
      reference: null,
    });
  });

  it('FR-003, FR-004: el de referencia va aparte, estimado y con fecha de tasa', async () => {
    await ctx.contribute(carlos);

    await expect(ctx.service.balances(andrea, ctx.fundId, 'COP')).resolves.toEqual({
      accountingUsdMinor: 30_000,
      reference: {
        currency: 'COP',
        amountMinor: 107_240_602,
        rate: '3574.68673700',
        sourceUpdatedAt: '2026-11-28T00:02:31.000Z',
        stale: false,
        estimated: true,
      },
    });
  });

  it('un fondo sin movimientos tiene saldo cero', async () => {
    const { accountingUsdMinor, reference } = await ctx.service.balances(andrea, ctx.fundId, 'COP');

    expect([accountingUsdMinor, reference?.amountMinor]).toEqual([0, 0]);
  });

  it('sin tasas, la referencia responde 503 pero el contable sigue disponible', async () => {
    await ctx.contribute(carlos);
    ctx.fetchLatest.mockRejectedValue(new RateSourceError('caída'));

    await expect(ctx.service.balances(andrea, ctx.fundId, 'COP')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    await expect(ctx.service.balances(andrea, ctx.fundId)).resolves.toMatchObject({
      accountingUsdMinor: 30_000,
    });
  });

  it('no revela el saldo a quien no es integrante → 404', async () => {
    await expect(ctx.service.balances(randomUUID(), ctx.fundId)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
