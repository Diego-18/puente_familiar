import { randomUUID } from 'node:crypto';
import { RateSourceError } from '../src/modules/exchange-rates/open-er-api.client';
import { createFamilyWithRates, type Family } from './contributions-helpers';
import { api, createAccount, UNKNOWN_ID } from './funds-helpers';
import { addMember, decide, fundFamily, requestWithdrawal } from './withdrawals-helpers';

const PROBLEM = /application\/problem\+json/;
const IN_COP = { usdAmountMinor: 10_000, deliveryCurrency: 'COP' };

describe('Solicitudes de retiro (e2e, 007)', () => {
  let family: Family;
  const fetchLatest = jest.fn();

  beforeEach(async () => {
    family = await fundFamily(await createFamilyWithRates(fetchLatest));
  });

  afterEach(async () => {
    await family.app.close();
  });

  const list = (token?: string, query = '') =>
    api(family.app, token).get(`/funds/${family.fundId}/withdrawals${query}`);

  const detail = (id: string, token?: string) =>
    api(family.app, token).get(`/funds/${family.fundId}/withdrawals/${id}`);

  describe('POST /funds/{fundId}/withdrawals', () => {
    it('reserva y estima en COP con Location → 201 (FR-001, FR-002)', async () => {
      const response = await requestWithdrawal(family, family.andrea, IN_COP).expect(201);

      expect(response.body).toEqual({
        id: expect.any(String),
        fundId: family.fundId,
        beneficiaryId: family.andrea.id,
        usdAmountMinor: 10_000,
        deliveryCurrency: 'COP',
        estimate: {
          deliveryAmountMinor: 35_746_867,
          rate: '3574.68673700',
          sourceUpdatedAt: '2026-11-28T00:02:31.000Z',
          stale: false,
          estimated: true,
          attribution: {
            text: 'Rates By Exchange Rate API',
            url: 'https://www.exchangerate-api.com',
          },
        },
        deliveryAmountMinor: null,
        rateApplied: null,
        rateAsOf: null,
        status: 'pending',
        rejectionReason: null,
        simulated: false,
        createdAt: expect.any(String),
        approvedAt: null,
        disbursedAt: null,
      });
      expect(response.headers.location).toBe(
        `/api/v1/funds/${family.fundId}/withdrawals/${response.body.id}`,
      );
    });

    it('por encima del disponible → 409 (FR-003)', async () => {
      await requestWithdrawal(family, family.andrea, { ...IN_COP, usdAmountMinor: 25_000 }).expect(
        201,
      );

      const response = await requestWithdrawal(family, family.andrea).expect(409);

      expect(response.type).toMatch(PROBLEM);
    });

    it('repetir la clave → 200 con el original; con otro cuerpo → 409 (R5)', async () => {
      const key = randomUUID();
      const first = await requestWithdrawal(family, family.andrea, IN_COP, key).expect(201);

      const again = await requestWithdrawal(family, family.andrea, IN_COP, key).expect(200);
      await requestWithdrawal(family, family.andrea, undefined, key).expect(409);

      expect(again.body).toEqual(first.body);
      expect(again.headers.location).toBeUndefined();
      expect((await list(family.andrea.token).expect(200)).body.meta.total).toBe(1);
    });

    it('sin la cabecera Idempotency-Key → 422', async () => {
      const response = await api(family.app, family.andrea.token)
        .post(`/funds/${family.fundId}/withdrawals`, IN_COP)
        .expect(422);

      expect(response.body.errors).toEqual([expect.objectContaining({ field: 'Idempotency-Key' })]);
    });

    it.each([
      ['usdAmountMinor', { usdAmountMinor: 0, deliveryCurrency: 'USD' }],
      ['usdAmountMinor', { usdAmountMinor: 10.5, deliveryCurrency: 'USD' }],
      ['usdAmountMinor', { usdAmountMinor: '100', deliveryCurrency: 'USD' }],
      ['deliveryCurrency', { usdAmountMinor: 100, deliveryCurrency: 'GBP' }],
      ['status', { ...IN_COP, status: 'approved' }],
    ])('rechaza un %s inválido → 422', async (field, body) => {
      const response = await requestWithdrawal(family, family.andrea, body).expect(422);

      expect(response.body.errors).toEqual(
        expect.arrayContaining([expect.objectContaining({ field })]),
      );
    });

    it('sin permiso de solicitar → 403', async () => {
      const response = await requestWithdrawal(family, family.carlos).expect(403);

      expect(response.type).toMatch(PROBLEM);
    });

    it('un fondo ajeno e inexistente responden igual → 404; sin sesión → 401', async () => {
      const stranger = await createAccount(family.app, 'extrano');

      const foreign = await requestWithdrawal(family, stranger).expect(404);
      const missing = await requestWithdrawal({ ...family, fundId: UNKNOWN_ID }, stranger).expect(
        404,
      );

      expect(foreign.body.detail).toBe(missing.body.detail);
      await api(family.app).post(`/funds/${family.fundId}/withdrawals`, IN_COP).expect(401);
    });

    it('sin tasa disponible → 503', async () => {
      fetchLatest.mockRejectedValue(new RateSourceError('caída'));

      await requestWithdrawal(family, family.andrea, IN_COP).expect(503);
    });
  });

  describe('GET /funds/{fundId}/withdrawals', () => {
    it('la beneficiaria ve las suyas; el administrador, todas (FR-008)', async () => {
      const lucia = await addMember(family, 'lucia', ['beneficiary']);
      const mine = await requestWithdrawal(family, family.andrea).expect(201);
      const theirs = await requestWithdrawal(family, lucia).expect(201);

      const own = await list(family.andrea.token).expect(200);
      const admin = await list(family.maria.token).expect(200);
      const none = await list(family.carlos.token).expect(200);

      expect(own.body.data.map((item: { id: string }) => item.id)).toEqual([mine.body.id]);
      expect(admin.body.meta).toEqual({ page: 1, limit: 20, total: 2, totalPages: 1 });
      expect(none.body.data).toEqual([]);
      await detail(theirs.body.id, family.andrea.token).expect(404);
      await detail(theirs.body.id, family.maria.token).expect(200);
    });

    it('filtra por estado → 200', async () => {
      const { body } = await requestWithdrawal(family, family.andrea).expect(201);
      await requestWithdrawal(family, family.andrea).expect(201);
      await decide(family, family.andrea, body.id, { status: 'cancelled' }).expect(200);

      const response = await list(family.maria.token, '?status=cancelled').expect(200);

      expect(response.body.data.map((item: { id: string }) => item.id)).toEqual([body.id]);
    });

    it.each(['?limit=101', '?status=paid'])('rechaza %s → 422', async (query) => {
      await list(family.andrea.token, query).expect(422);
    });

    it('un fondo ajeno → 404; sin sesión → 401', async () => {
      const stranger = await createAccount(family.app, 'extrano');

      await list(stranger.token).expect(404);
      await list().expect(401);
    });
  });

  describe('GET /funds/{fundId}/withdrawals/{withdrawalId}', () => {
    it('devuelve la solicitud → 200', async () => {
      const { body } = await requestWithdrawal(family, family.andrea).expect(201);

      const response = await detail(body.id, family.andrea.token).expect(200);

      expect(response.body).toMatchObject({ id: body.id, status: 'pending' });
    });

    it('una inexistente → 404; un id malformado → 400; sin sesión → 401', async () => {
      await detail(UNKNOWN_ID, family.maria.token).expect(404);
      await detail('abc', family.maria.token).expect(400);
      await detail(UNKNOWN_ID).expect(401);
    });
  });
});
