import type { INestApplication } from '@nestjs/common';
import { api, createAccount, createFund, UNKNOWN_ID, type Account } from './funds-helpers';
import { createTestApp, loginAsAdmin } from './helpers';

describe('Fondos (e2e, 004)', () => {
  let app: INestApplication;
  let maria: Account;
  let carlos: Account;

  beforeEach(async () => {
    app = await createTestApp();
    maria = await createAccount(app, 'maria');
    carlos = await createAccount(app, 'carlos');
  });

  afterEach(async () => {
    await app.close();
  });

  describe('POST /funds', () => {
    it('crea el fondo en USD con Location → 201 (FR-001, FR-002)', async () => {
      const response = await api(app, maria.token)
        .post('/funds', { name: '  Fondo familiar ' })
        .expect(201);

      expect(response.body).toEqual({
        id: expect.any(String),
        name: 'Fondo familiar',
        baseCurrency: 'USD',
        createdBy: maria.id,
        createdAt: expect.any(String),
      });
      expect(response.headers.location).toBe(`/api/v1/funds/${response.body.id}`);
    });

    it.each([
      ['nombre en blanco', { name: '   ' }],
      ['nombre demasiado largo', { name: 'a'.repeat(121) }],
      ['moneda no editable', { name: 'Fondo', baseCurrency: 'COP' }],
    ])('rechaza %s → 422', async (_case, body) => {
      await api(app, maria.token).post('/funds', body).expect(422);
    });

    it('rechaza una cuenta sin documento → 422 (FR-010)', async () => {
      const token = await loginAsAdmin(app);

      const response = await api(app, token).post('/funds', { name: 'Fondo' }).expect(422);

      expect(response.body.detail).toContain('documento');
    });

    it('exige sesión → 401', async () => {
      await api(app).post('/funds', { name: 'Fondo' }).expect(401);
    });
  });

  describe('GET /funds', () => {
    it('lista solo los fondos propios, paginados → 200 (FR-008)', async () => {
      const fundId = await createFund(app, maria);

      const own = await api(app, maria.token).get('/funds').expect(200);
      const other = await api(app, carlos.token).get('/funds').expect(200);

      expect(own.body.data.map((fund: { id: string }) => fund.id)).toEqual([fundId]);
      expect(own.body.meta).toEqual({ page: 1, limit: 20, total: 1, totalPages: 1 });
      expect(other.body.data).toEqual([]);
    });

    it('rechaza una paginación inválida → 422', async () => {
      await api(app, maria.token).get('/funds?limit=101').expect(422);
    });

    it('exige sesión → 401', async () => {
      await api(app).get('/funds').expect(401);
    });
  });

  describe('GET /funds/{fundId}', () => {
    it('muestra el fondo a su integrante → 200', async () => {
      const fundId = await createFund(app, maria);

      const response = await api(app, maria.token).get(`/funds/${fundId}`).expect(200);

      expect(response.body.id).toBe(fundId);
    });

    it('responde igual para lo ajeno y lo inexistente → 404 (FR-008)', async () => {
      const fundId = await createFund(app, maria);

      const foreign = await api(app, carlos.token).get(`/funds/${fundId}`).expect(404);
      const missing = await api(app, carlos.token).get(`/funds/${UNKNOWN_ID}`).expect(404);

      expect(foreign.body.detail).toBe(missing.body.detail);
    });

    it('rechaza un id malformado → 400', async () => {
      await api(app, maria.token).get('/funds/abc').expect(400);
    });

    it('exige sesión → 401', async () => {
      await api(app).get(`/funds/${UNKNOWN_ID}`).expect(401);
    });
  });

  it('no permite borrar una cuenta con registros en fondos → 409', async () => {
    await createFund(app, maria);
    const admin = await loginAsAdmin(app);

    await api(app, admin).delete(`/users/${maria.id}`).expect(409);
    await api(app, admin).delete(`/users/${carlos.id}`).expect(204);
  });
});
