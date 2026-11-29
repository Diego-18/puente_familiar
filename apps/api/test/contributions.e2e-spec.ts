import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { RateSourceError } from '../src/modules/exchange-rates/open-er-api.client';
import { contribute, createFamilyWithRates, type Family } from './contributions-helpers';
import { api, createAccount, UNKNOWN_ID } from './funds-helpers';

const PROBLEM = /application\/problem\+json/;

describe('Aportes (e2e, 006)', () => {
  let family: Family;
  const fetchLatest = jest.fn();

  beforeEach(async () => {
    family = await createFamilyWithRates(fetchLatest);
  });

  afterEach(async () => {
    await family.app.close();
  });

  const list = (token?: string, query = '') =>
    api(family.app, token).get(`/funds/${family.fundId}/contributions${query}`);

  describe('POST /funds/{fundId}/contributions', () => {
    it('registra 300 USD con Location → 201 (FR-001)', async () => {
      const response = await contribute(family, family.carlos).expect(201);

      expect(response.body).toEqual({
        id: expect.any(String),
        fundId: family.fundId,
        contributorId: family.carlos.id,
        amountMinor: 30_000,
        currency: 'USD',
        usdAmountMinor: 30_000,
        rateApplied: null,
        rateAsOf: null,
        status: 'valid',
        source: 'SIMULATED',
        note: null,
        createdAt: expect.any(String),
      });
      expect(response.headers.location).toBe(
        `/api/v1/funds/${family.fundId}/contributions/${response.body.id}`,
      );
    });

    it('en EUR guarda el equivalente en USD y la tasa (FR-002)', async () => {
      const { body } = await contribute(family, family.carlos, {
        amountMinor: 8_000,
        currency: 'EUR',
        note: '  Mensualidad ',
      }).expect(201);

      expect(body).toMatchObject({
        amountMinor: 8_000,
        usdAmountMinor: 10_000,
        rateApplied: '0.80000000',
        rateAsOf: '2026-11-28T00:02:31.000Z',
        note: 'Mensualidad',
      });
    });

    it('repetir la clave devuelve el original → 200; con otro cuerpo → 409 (R5)', async () => {
      const key = randomUUID();
      const first = await contribute(family, family.carlos, undefined, key).expect(201);

      const again = await contribute(family, family.carlos, undefined, key).expect(200);
      const changed = await contribute(
        family,
        family.carlos,
        { amountMinor: 1, currency: 'USD' },
        key,
      ).expect(409);

      expect(again.body).toEqual(first.body);
      expect(again.headers.location).toBeUndefined();
      expect(changed.type).toMatch(PROBLEM);
      expect((await list(family.carlos.token).expect(200)).body.meta.total).toBe(1);
    });

    it.each([
      ['ausente', undefined],
      ['que no es un UUID', 'abc'],
    ])('con la cabecera Idempotency-Key %s → 422', async (_case, key) => {
      const pending = api(family.app, family.carlos.token).post(
        `/funds/${family.fundId}/contributions`,
        { amountMinor: 100, currency: 'USD' },
      );
      if (key) pending.set('Idempotency-Key', key);

      const response = await pending.expect(422);

      expect(response.body.errors).toEqual([expect.objectContaining({ field: 'Idempotency-Key' })]);
    });

    it.each([
      ['amountMinor', { amountMinor: 0, currency: 'USD' }],
      ['amountMinor', { amountMinor: 10.5, currency: 'USD' }],
      ['amountMinor', { amountMinor: '100', currency: 'USD' }],
      ['amountMinor', { amountMinor: 1_000_000_000_000, currency: 'USD' }],
      ['amountMinor', { amountMinor: 1, currency: 'COP' }],
      ['currency', { amountMinor: 100, currency: 'GBP' }],
      ['note', { amountMinor: 100, currency: 'USD', note: 'a'.repeat(281) }],
      ['note', { amountMinor: 100, currency: 'USD', note: null }],
      ['source', { amountMinor: 100, currency: 'USD', source: 'REAL' }],
    ])('rechaza un %s inválido → 422', async (field, body) => {
      const response = await contribute(family, family.carlos, body).expect(422);

      expect(response.body.errors).toEqual(
        expect.arrayContaining([expect.objectContaining({ field })]),
      );
    });

    it('sin permiso de aportar → 403', async () => {
      const response = await contribute(family, family.andrea).expect(403);

      expect(response.type).toMatch(PROBLEM);
    });

    it('responde igual para un fondo ajeno y uno inexistente → 404', async () => {
      const stranger = await createAccount(family.app, 'extrano');

      const foreign = await contribute(family, stranger).expect(404);
      const missing = await contribute({ ...family, fundId: UNKNOWN_ID }, stranger).expect(404);

      expect(foreign.body.detail).toBe(missing.body.detail);
    });

    it('exige sesión → 401', async () => {
      await api(family.app).post(`/funds/${family.fundId}/contributions`, {}).expect(401);
    });

    it('sin tasa disponible → 503', async () => {
      fetchLatest.mockRejectedValue(new RateSourceError('caída'));

      await contribute(family, family.carlos, { amountMinor: 100, currency: 'EUR' }).expect(503);
    });

    it('permite la cabecera Idempotency-Key desde el navegador (CORS)', async () => {
      const response = await request(family.app.getHttpServer())
        .options(`/api/v1/funds/${family.fundId}/contributions`)
        .set('Origin', 'http://localhost:3001')
        .set('Access-Control-Request-Method', 'POST')
        .expect(204);

      expect(response.headers['access-control-allow-headers']).toContain('Idempotency-Key');
    });
  });

  describe('GET /funds/{fundId}/contributions', () => {
    it('muestra los propios; con permiso, todos → 200 (FR-006)', async () => {
      await contribute(family, family.carlos).expect(201);

      const admin = await list(family.maria.token).expect(200);
      const other = await list(family.andrea.token).expect(200);

      expect(admin.body.meta).toEqual({ page: 1, limit: 20, total: 1, totalPages: 1 });
      expect(admin.body.data[0].contributorId).toBe(family.carlos.id);
      expect(other.body.data).toEqual([]);
    });

    it('rechaza una paginación inválida → 422', async () => {
      await list(family.carlos.token, '?limit=101').expect(422);
    });

    it('un fondo ajeno → 404; sin sesión → 401', async () => {
      const stranger = await createAccount(family.app, 'extrano');

      await list(stranger.token).expect(404);
      await list().expect(401);
    });
  });
});
