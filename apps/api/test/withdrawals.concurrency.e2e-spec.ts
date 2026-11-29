import { randomUUID } from 'node:crypto';
import { createFamily, reverse, type Family } from './contributions-helpers';
import { api, createFundsApp, useDatabase } from './funds-helpers';
import { decide, disburse, fundFamily, requestWithdrawal } from './withdrawals-helpers';

const IN_USD = { usdAmountMinor: 20_000, deliveryCurrency: 'USD' };
const statuses = (responses: { status: number }[]) =>
  responses.map((response) => response.status).sort();

/** Solo en USD: contra una base real no se capturan tasas sintéticas. */
describe(`Concurrencia de retiros (e2e, 007, ${useDatabase ? 'PostgreSQL' : 'memoria'})`, () => {
  jest.setTimeout(useDatabase ? 120_000 : 15_000);

  let family: Family;

  beforeEach(async () => {
    family = await fundFamily(await createFamily(await createFundsApp()));
  });

  afterEach(async () => {
    await family.app.close();
  });

  const get = async (path: string) =>
    (await api(family.app, family.maria.token).get(`/funds/${family.fundId}${path}`).expect(200))
      .body;
  const balance = async () => (await get('/balances')).accountingUsdMinor as number;

  it('dos solicitudes simultáneas por el mismo saldo: una 201 y una 409 (NFR-001)', async () => {
    const responses = await Promise.all([
      requestWithdrawal(family, family.andrea, IN_USD),
      requestWithdrawal(family, family.andrea, IN_USD),
    ]);

    expect(statuses(responses)).toEqual([201, 409]);
    expect((await get('/withdrawals')).meta.total).toBe(1);
  });

  it('dos envíos simultáneos con la misma clave: una sola solicitud (R2)', async () => {
    const key = randomUUID();

    const responses = await Promise.all([
      requestWithdrawal(family, family.andrea, IN_USD, key),
      requestWithdrawal(family, family.andrea, IN_USD, key),
    ]);

    expect(statuses(responses)).toEqual([200, 201]);
    expect(responses[0].body.id).toBe(responses[1].body.id);
  });

  it('dos desembolsos simultáneos: solo uno descuenta (R2)', async () => {
    const { body } = await requestWithdrawal(family, family.andrea, IN_USD).expect(201);
    await decide(family, family.maria, body.id).expect(200);

    const responses = await Promise.all([
      disburse(family, family.maria, body.id),
      disburse(family, family.maria, body.id),
    ]);

    expect(statuses(responses)).toEqual([201, 409]);
    await expect(balance()).resolves.toBe(10_000);
  });

  it('solicitar y anular el aporte a la vez: solo una operación entra (SC-002)', async () => {
    const [contribution] = (await get('/contributions')).data;

    const responses = await Promise.all([
      requestWithdrawal(family, family.andrea, IN_USD),
      reverse(family, family.carlos, contribution.id),
    ]);

    expect(responses.filter((response) => response.status === 409)).toHaveLength(1);
    expect(responses.filter((response) => response.status === 201)).toHaveLength(1);
  });

  it('rechazar y cancelar se guardan y liberan la reserva (FR-003, FR-007)', async () => {
    const rejected = await requestWithdrawal(family, family.andrea, IN_USD).expect(201);
    await decide(family, family.maria, rejected.body.id, {
      status: 'rejected',
      reason: 'Falta el soporte',
    }).expect(200);
    const cancelled = await requestWithdrawal(family, family.andrea, IN_USD).expect(201);
    await decide(family, family.andrea, cancelled.body.id, { status: 'cancelled' }).expect(200);

    await expect(get(`/withdrawals/${rejected.body.id}`)).resolves.toMatchObject({
      status: 'rejected',
      rejectionReason: 'Falta el soporte',
    });
    await expect(get(`/withdrawals/${cancelled.body.id}`)).resolves.toMatchObject({
      status: 'cancelled',
    });
    await requestWithdrawal(family, family.andrea, IN_USD).expect(201);
    await expect(balance()).resolves.toBe(30_000);
  });

  it('lo guardado se devuelve igual en cada paso (FR-007)', async () => {
    const created = await requestWithdrawal(family, family.andrea, IN_USD).expect(201);
    await expect(get(`/withdrawals/${created.body.id}`)).resolves.toMatchObject({
      status: 'pending',
      createdAt: created.body.createdAt,
    });

    const approved = await decide(family, family.maria, created.body.id).expect(200);
    await expect(get(`/withdrawals/${created.body.id}`)).resolves.toEqual(approved.body);

    const key = randomUUID();
    const disbursed = await disburse(family, family.maria, created.body.id, key).expect(201);
    await expect(get(`/withdrawals/${created.body.id}`)).resolves.toEqual(disbursed.body);
    const again = await disburse(family, family.maria, created.body.id, key).expect(200);

    expect(again.body).toEqual(disbursed.body);
    expect(disbursed.body).toMatchObject({
      deliveryAmountMinor: 20_000,
      rateApplied: '1.00000000',
      rateAsOf: null,
      simulated: true,
    });
    await expect(balance()).resolves.toBe(10_000);
    expect((await get('/withdrawals?status=disbursed')).meta.total).toBe(1);
  });
});
