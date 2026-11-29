import { ServiceUnavailableException } from '@nestjs/common';
import { ExchangeRatesService } from '../src/modules/exchange-rates/exchange-rates.service';
import { createFamilyWithRates, reverse, type Family } from './contributions-helpers';
import { api, UNKNOWN_ID } from './funds-helpers';
import { addMember, decide, fundFamily, requestWithdrawal } from './withdrawals-helpers';

const PROBLEM = /application\/problem\+json/;
const IN_COP = { usdAmountMinor: 10_000, deliveryCurrency: 'COP' };

describe('Aprobación, rechazo y cancelación (e2e, 007)', () => {
  let family: Family;
  let id: string;
  const fetchLatest = jest.fn();

  beforeEach(async () => {
    family = await fundFamily(await createFamilyWithRates(fetchLatest));
    id = (await requestWithdrawal(family, family.andrea, IN_COP).expect(201)).body.id;
  });

  afterEach(async () => {
    await family.app.close();
  });

  const detail = async () =>
    (await api(family.app, family.maria.token).get(`/funds/${family.fundId}/withdrawals/${id}`))
      .body;

  it('aprobar fija tasa y monto en COP → 200 (FR-005)', async () => {
    const response = await decide(family, family.maria, id).expect(200);

    expect(response.body).toMatchObject({
      status: 'approved',
      deliveryAmountMinor: 35_746_867,
      rateApplied: '3574.68673700',
      rateAsOf: '2026-11-28T00:02:31.000Z',
      approvedAt: expect.any(String),
      estimate: null,
      simulated: false,
    });
  });

  it('rechazar guarda el motivo recortado → 200 (FR-004)', async () => {
    const response = await decide(family, family.maria, id, {
      status: 'rejected',
      reason: '  Falta el soporte ',
    }).expect(200);

    expect(response.body).toMatchObject({
      status: 'rejected',
      rejectionReason: 'Falta el soporte',
    });
  });

  it('la beneficiaria cancela la suya → 200 (FR-007)', async () => {
    const response = await decide(family, family.andrea, id, { status: 'cancelled' }).expect(200);

    expect(response.body.status).toBe('cancelled');
  });

  it.each([
    ['reason', { status: 'rejected' }],
    ['reason', { status: 'rejected', reason: '   ' }],
    ['reason', { status: 'approved', reason: 'no' }],
    ['status', { status: 'disbursed' }],
    ['status', {}],
    ['usdAmountMinor', { status: 'approved', usdAmountMinor: 1 }],
  ])('rechaza un %s inválido → 422', async (field, body) => {
    const response = await decide(family, family.maria, id, body).expect(422);

    expect(response.body.errors).toEqual(
      expect.arrayContaining([expect.objectContaining({ field })]),
    );
  });

  it('una transición inválida → 409 (FR-007)', async () => {
    await decide(family, family.maria, id).expect(200);

    const again = await decide(family, family.maria, id).expect(409);
    await decide(family, family.andrea, id, { status: 'cancelled' }).expect(409);

    expect(again.type).toMatch(PROBLEM);
  });

  it('solo el administrador aprueba; solo la beneficiaria cancela → 403 (FR-004)', async () => {
    await decide(family, family.andrea, id).expect(403);
    await decide(family, family.maria, id, { status: 'cancelled' }).expect(403);
  });

  it('nadie aprueba su propia solicitud → 403', async () => {
    const lucia = await addMember(family, 'lucia', ['administrator', 'beneficiary']);
    const own = await requestWithdrawal(family, lucia).expect(201);

    await decide(family, lucia, own.body.id).expect(403);
    await decide(family, family.maria, own.body.id).expect(200);
  });

  it('quien no puede verla → 404; sin sesión → 401', async () => {
    await decide(family, family.carlos, id).expect(404);
    await decide(family, family.maria, UNKNOWN_ID).expect(404);
    await api(family.app)
      .patch(`/funds/${family.fundId}/withdrawals/${id}`, { status: 'approved' })
      .expect(401);
  });

  it('sin tasa para fijar la conversión → 503 y sigue pendiente', async () => {
    jest
      .spyOn(family.app.get(ExchangeRatesService, { strict: false }), 'usdQuoter')
      .mockRejectedValue(new ServiceUnavailableException('Sin tasa'));

    await decide(family, family.maria, id).expect(503);

    await expect(detail()).resolves.toMatchObject({ status: 'pending', estimate: null });
  });

  it('un aporte comprometido por la reserva no se anula → 409 (SC-002)', async () => {
    const contributions = await api(family.app, family.carlos.token)
      .get(`/funds/${family.fundId}/contributions`)
      .expect(200);
    const contributionId = contributions.body.data[0].id as string;

    await reverse(family, family.carlos, contributionId).expect(409);
    await decide(family, family.andrea, id, { status: 'cancelled' }).expect(200);
    await reverse(family, family.carlos, contributionId).expect(201);
  });
});
