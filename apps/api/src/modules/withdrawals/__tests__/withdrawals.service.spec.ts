import { randomUUID } from 'node:crypto';
import { RateSourceError } from '../../exchange-rates/open-er-api.client';
import { PAGE, setup } from './fixtures';

describe('Solicitud y reserva (007)', () => {
  it('reserva 100 USD de 300 y estima el monto en COP (FR-001, FR-002, FR-003)', async () => {
    const { request, reserved, balance, andrea, fundId } = await setup();

    const withdrawal = await request();

    expect(withdrawal).toMatchObject({
      fundId,
      beneficiaryId: andrea,
      usdAmountMinor: 10_000,
      deliveryCurrency: 'COP',
      status: 'pending',
      simulated: false,
      deliveryAmountMinor: null,
      rateApplied: null,
      rateAsOf: null,
      estimate: {
        deliveryAmountMinor: 35_746_867,
        rate: '3574.68673700',
        sourceUpdatedAt: '2026-11-28T00:02:31.000Z',
        stale: false,
        estimated: true,
      },
    });
    expect(withdrawal).not.toHaveProperty('idempotencyKey');
    await expect(reserved()).resolves.toBe(10_000);
    await expect(balance()).resolves.toBe(30_000);
  });

  it('rechaza lo que supera el disponible, contando reservas (FR-003, D2)', async () => {
    const { request, reserved } = await setup();
    await request(undefined, { usdAmountMinor: 25_000 });

    await expect(request(undefined, { usdAmountMinor: 5_001 })).rejects.toMatchObject({
      status: 409,
    });
    await request(undefined, { usdAmountMinor: 5_000 });
    await expect(reserved()).resolves.toBe(30_000);
  });

  it('dos solicitudes simultáneas no superan el saldo (NFR-001)', async () => {
    const { request, reserved } = await setup();
    const input = { usdAmountMinor: 20_000 };

    const results = await Promise.allSettled([
      request(undefined, input),
      request(undefined, input),
    ]);

    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
    await expect(reserved()).resolves.toBe(20_000);
  });

  it.each([0, -1, 1.5])('rechaza el monto %p', async (usdAmountMinor) => {
    const { request } = await setup();

    await expect(request(undefined, { usdAmountMinor })).rejects.toMatchObject({ status: 422 });
  });

  it('solo quien puede solicitar crea retiros; un ajeno no ve el fondo', async () => {
    const { request, carlos, maria } = await setup();

    await expect(request(carlos)).rejects.toMatchObject({ status: 403 });
    await expect(request(maria)).rejects.toMatchObject({ status: 403 });
    await expect(request(randomUUID())).rejects.toMatchObject({ status: 404 });
  });

  it('repetir la clave devuelve la solicitud original sin reservar de nuevo (D6)', async () => {
    const { withdrawals, andrea, fundId, reserved } = await setup();
    const key = randomUUID();
    const input = { usdAmountMinor: 20_000, deliveryCurrency: 'COP' as const };

    const first = await withdrawals.create(andrea, fundId, key, input);
    const second = await withdrawals.create(andrea, fundId, key.toUpperCase(), input);

    expect(second).toEqual({ withdrawal: first.withdrawal, replayed: true });
    await expect(reserved()).resolves.toBe(20_000);
    await expect(
      withdrawals.create(andrea, fundId, key, { ...input, usdAmountMinor: 100 }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('sin tasa no se crea ni se reserva; en USD no hace falta (FR-002)', async () => {
    const context = await setup();
    // El aporte inicial en USD no capturó tasas: la fuente falla desde el principio.
    context.fetchLatest.mockRejectedValue(new RateSourceError('sin fuente'));

    await expect(context.request()).rejects.toMatchObject({ status: 503 });
    await expect(context.reserved()).resolves.toBe(0);

    const inUsd = await context.request(undefined, { deliveryCurrency: 'USD' });
    expect(inUsd.estimate).toMatchObject({ deliveryAmountMinor: 10_000, rate: '1.00000000' });
    await context.decide(inUsd.id, 'approved');
    await context.disburse(inUsd.id);
    await expect(context.balance()).resolves.toBe(20_000);
  });

  it('la consulta sigue respondiendo sin tasa: la estimación queda nula (FR-008)', async () => {
    const context = await setup();
    const { id } = await context.request();
    jest.spyOn(context.rates, 'usdQuoter').mockRejectedValue(new Error('sin tasas'));

    const found = await context.withdrawals.get(context.andrea, context.fundId, id);

    expect(found).toMatchObject({ id, estimate: null });
  });
});

describe('Aprobación y rechazo (007)', () => {
  it('aprobar fija tasa y monto en COP con la tasa vigente (FR-005, D1)', async () => {
    const { request, decide, reserved } = await setup();
    const { id } = await request();

    const approved = await decide(id, 'approved');

    expect(approved).toMatchObject({
      status: 'approved',
      deliveryAmountMinor: 35_746_867,
      rateApplied: '3574.68673700',
      rateAsOf: '2026-11-28T00:02:31.000Z',
      approvedAt: expect.any(String),
      estimate: null,
      simulated: false,
    });
    await expect(reserved()).resolves.toBe(10_000);
  });

  it('solo quien puede aprobar decide (FR-004)', async () => {
    const { request, decide, carlos, andrea } = await setup();
    const { id } = await request();

    await expect(decide(id, 'approved', andrea)).rejects.toMatchObject({ status: 403 });
    await expect(decide(id, 'rejected', andrea)).rejects.toMatchObject({ status: 403 });
    await expect(decide(id, 'approved', carlos)).rejects.toMatchObject({ status: 404 });
  });

  it('un administrador no aprueba ni desembolsa su propia solicitud (D5)', async () => {
    const { addMember, request, decide, disburse } = await setup();
    const both = await addMember(['administrator', 'beneficiary']);
    const { id } = await request(both);

    await expect(decide(id, 'approved', both)).rejects.toMatchObject({ status: 403 });
    await decide(id, 'approved');
    await expect(disburse(id, both)).rejects.toMatchObject({ status: 403 });
  });

  it.each([undefined, '', '  ', 'no'])('rechazar con motivo %p falla (FR-004)', async (reason) => {
    const { withdrawals, request, maria, fundId, reserved } = await setup();
    const { id } = await request();

    await expect(
      withdrawals.update(maria, fundId, id, { status: 'rejected', reason }),
    ).rejects.toMatchObject({ status: 422 });
    await expect(reserved()).resolves.toBe(10_000);
  });

  it('rechazar guarda el motivo y libera la reserva (FR-003, FR-007)', async () => {
    const { request, decide, reserved } = await setup();
    const { id } = await request();

    const rejected = await decide(id, 'rejected');

    expect(rejected).toMatchObject({
      status: 'rejected',
      rejectionReason: 'Falta el soporte',
      estimate: null,
    });
    await expect(reserved()).resolves.toBe(0);
  });

  it('cancelar libera la reserva y solo lo hace la beneficiaria (FR-003, FR-007)', async () => {
    const { request, decide, maria, reserved } = await setup();
    const { id } = await request(undefined, { usdAmountMinor: 30_000 });

    await expect(decide(id, 'cancelled', maria)).rejects.toMatchObject({ status: 403 });
    await expect(decide(id, 'cancelled')).resolves.toMatchObject({ status: 'cancelled' });
    await expect(reserved()).resolves.toBe(0);
    await expect(request(undefined, { usdAmountMinor: 30_000 })).resolves.toBeDefined();
  });

  it('cada cambio de estado queda en la auditoría (NFR-002)', async () => {
    const { funds, request, decide, disburse } = await setup();
    const append = jest.spyOn(funds.audit, 'append');
    const { id } = await request();
    await decide(id, 'approved');
    await disburse(id);

    expect(append.mock.calls.map(([event]) => [event.action, event.entityId])).toEqual([
      ['withdrawal.created', id],
      ['withdrawal.approved', id],
      ['withdrawal.disbursed', id],
    ]);
  });
});

describe('Visibilidad (007, FR-008)', () => {
  it('la beneficiaria ve las suyas; quien aprueba, todas', async () => {
    const { withdrawals, addMember, request, andrea, maria, carlos, fundId } = await setup();
    const other = await addMember(['beneficiary']);
    const mine = await request();
    const theirs = await request(other);
    const ids = async (userId: string) =>
      (await withdrawals.list(userId, fundId, PAGE)).items.map((item) => item.id).sort();

    await expect(ids(andrea)).resolves.toEqual([mine.id]);
    await expect(ids(maria)).resolves.toEqual([mine.id, theirs.id].sort());
    await expect(ids(carlos)).resolves.toEqual([]);
    await expect(withdrawals.get(andrea, fundId, theirs.id)).rejects.toMatchObject({
      status: 404,
    });
    await expect(withdrawals.get(maria, fundId, theirs.id)).resolves.toMatchObject({
      id: theirs.id,
    });
  });

  it('filtra por estado y pagina', async () => {
    const { withdrawals, request, decide, maria, fundId } = await setup();
    const first = await request();
    await request();
    await decide(first.id, 'cancelled');

    const result = await withdrawals.list(maria, fundId, { ...PAGE, status: 'cancelled' });

    expect(result.items.map((item) => item.id)).toEqual([first.id]);
    expect(result.meta).toEqual({ page: 1, limit: 20, total: 1, totalPages: 1 });
  });
});

describe('Anulación de aportes con saldo reservado (007 sobre 006)', () => {
  it('no deja el disponible en negativo (SC-002)', async () => {
    const { ledgerService, request, decide, carlos, contribution, fundId, balance } = await setup();
    const { id } = await request();
    const reverse = () => ledgerService.reverse(carlos, fundId, contribution.id, 'Monto errado');

    await expect(reverse()).rejects.toMatchObject({ status: 409 });
    await expect(balance()).resolves.toBe(30_000);

    await decide(id, 'cancelled');
    await expect(reverse()).resolves.toBeDefined();
  });
});
