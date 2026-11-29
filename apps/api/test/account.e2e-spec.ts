import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { api, createAccount, UNKNOWN_ID, type Account } from './funds-helpers';
import { createTestApp, documentAccount } from './helpers';

describe('Perfil propio (e2e, 011)', () => {
  let app: INestApplication;
  let ana: Account;
  let luis: Account;
  const { password } = documentAccount;
  const newPassword = 'otra-clave-de-prueba';

  beforeEach(async () => {
    app = await createTestApp();
    ana = await createAccount(app, 'ana');
    luis = await createAccount(app, 'luis');
  });

  afterEach(async () => {
    await app.close();
  });

  const login = (email: string, value: string) =>
    api(app).post('/sessions', { email, password: value });

  describe('PATCH /users/{userId}/profile', () => {
    const path = (id = ana.id) => `/users/${id}/profile`;

    it('cambia el nombre → 200 sin exponer datos sensibles (FR-001)', async () => {
      const response = await api(app, ana.token)
        .patch(path(), { name: '  Ana María ' })
        .expect(200);

      expect(response.body).toMatchObject({ id: ana.id, name: 'Ana María', email: ana.email });
      expect(response.body).not.toHaveProperty('passwordHash');
      expect(response.body.document).not.toHaveProperty('documentNumber');
    });

    it.each([
      ['nombre corto', { name: 'A' }],
      ['sin nombre', {}],
      ['correo', { name: 'Ana', email: 'x@example.com' }],
      ['rol', { name: 'Ana', role: 'admin' }],
    ])('rechaza %s → 422 (FR-002)', async (_case, body) => {
      await api(app, ana.token).patch(path(), body).expect(422);
    });

    it('rechaza cuenta ajena, id malformado y falta de sesión → 403, 400, 401', async () => {
      await api(app, luis.token).patch(path(), { name: 'Intruso' }).expect(403);
      await api(app, ana.token).patch(path(UNKNOWN_ID), { name: 'Intruso' }).expect(403);
      await api(app, ana.token).patch(path('abc'), { name: 'Ana' }).expect(400);
      await api(app).patch(path(), { name: 'Ana' }).expect(401);
    });
  });

  describe('PUT /users/{userId}/password', () => {
    const put = (token: string | undefined, body: object, id = ana.id) =>
      api(app, token).put(`/users/${id}/password`, body);

    it('cambia la contraseña → 204 y cierra las demás sesiones (FR-003, FR-005)', async () => {
      const other = (await login(ana.email, password).expect(201)).body.accessToken;

      await put(ana.token, { currentPassword: password, newPassword }).expect(204);

      const current = request(app.getHttpServer()).get('/api/v1/sessions/current');
      await current.set('Authorization', `Bearer ${other}`).expect(401);
      await api(app, ana.token).get('/sessions/current').expect(200);
      await login(ana.email, password).expect(401);
      await login(ana.email, newPassword).expect(201);
    });

    it('con la actual incorrecta → 422 en el campo, sin cerrar sesión (FR-004)', async () => {
      const response = await put(ana.token, {
        currentPassword: 'incorrecta-123',
        newPassword,
      }).expect(422);

      expect(response.body.errors[0].field).toBe('currentPassword');
      expect(JSON.stringify(response.body)).not.toContain('incorrecta-123');
      await api(app, ana.token).get('/sessions/current').expect(200);
    });

    it('rechaza una nueva corta, cuenta ajena y falta de sesión → 422, 403, 401', async () => {
      const body = { currentPassword: password, newPassword };

      await put(ana.token, { currentPassword: password, newPassword: 'corta' }).expect(422);
      await put(luis.token, body).expect(403);
      await put(undefined, body).expect(401);
    });
  });
});
