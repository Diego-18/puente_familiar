import { randomUUID } from 'node:crypto';
import { createFamilyWithRates, type Family } from './contributions-helpers';
import { api, UNKNOWN_ID } from './funds-helpers';
import { decide, disburse, fundFamily, requestWithdrawal } from './withdrawals-helpers';

const PROBLEM = /application\/problem\+json/;

describe('Desembolsos simulados (e2e, 007)', () => {
  let family: Family;
  let id: string;
  const fetchLatest = jest.fn();

  beforeEach(async () => {
    family = await fundFamily(await createFamilyWithRates(fetchLatest));
    const body = { usdAmountMinor: 10_000, deliveryCurrency: 'COP' };
    id = (await requestWithdrawal(family, family.andrea, body).expect(201)).body.id;
  });

  afterEach(async () => {
    await family.app.close();
  });

  const balance = async () =>
    (await api(family.app, family.maria.token).get(`/funds/${family.fundId}/balances`)).body
      .accountingUsdMinor as number;

  it('baja el saldo 100 USD y queda marcado como simulado → 201 (FR-006)', async () => {
    await decide(family, family.maria, id).expect(200);
    await expect(balance()).resolves.toBe(30_000);

    const response = await disburse(family, family.maria, id).expect(201);

    expect(response.body).toMatchObject({
      status: 'disbursed',
      simulated: true,
      deliveryAmountMinor: 35_746_867,
      disbursedAt: expect.any(String),
    });
    await expect(balance()).resolves.toBe(20_000);
  });

  it('repetir la clave → 200 sin volver a descontar; otra clave → 409', async () => {
    await decide(family, family.maria, id).expect(200);
    const key = randomUUID();
    const first = await disburse(family, family.maria, id, key).expect(201);

    const again = await disburse(family, family.maria, id, key).expect(200);
    await disburse(family, family.maria, id).expect(409);

    expect(again.body).toEqual(first.body);
    await expect(balance()).resolves.toBe(20_000);
  });

  it('una solicitud sin aprobar → 409 (FR-009)', async () => {
    const response = await disburse(family, family.maria, id).expect(409);

    expect(response.type).toMatch(PROBLEM);
  });

  it.each([
    ['rechazada', { status: 'rejected', reason: 'Falta el soporte' }],
    ['cancelada', { status: 'cancelled' }],
  ])('una solicitud %s → 409 (FR-009)', async (_case, body) => {
    const actor = body.status === 'cancelled' ? family.andrea : family.maria;
    await decide(family, actor, id, body).expect(200);

    await disburse(family, family.maria, id).expect(409);
    await expect(balance()).resolves.toBe(30_000);
  });

  it('sin la cabecera Idempotency-Key → 422', async () => {
    const response = await api(family.app, family.maria.token)
      .post(`/funds/${family.fundId}/withdrawals/${id}/disbursements`, {})
      .expect(422);

    expect(response.body.errors).toEqual([expect.objectContaining({ field: 'Idempotency-Key' })]);
  });

  it('solo el administrador desembolsa → 403; ajenos → 404; sin sesión → 401', async () => {
    await decide(family, family.maria, id).expect(200);

    await disburse(family, family.andrea, id).expect(403);
    await disburse(family, family.carlos, id).expect(404);
    await disburse(family, family.maria, UNKNOWN_ID).expect(404);
    await api(family.app)
      .post(`/funds/${family.fundId}/withdrawals/${id}/disbursements`, {})
      .expect(401);
  });
});
