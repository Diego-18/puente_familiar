import type { INestApplication } from '@nestjs/common';
import {
  api,
  createAccount,
  createFund,
  invite,
  join,
  UNKNOWN_ID,
  type Account,
} from './funds-helpers';
import { createTestApp, loginAsAdmin } from './helpers';

describe('Invitaciones (e2e, 004)', () => {
  let app: INestApplication;
  let maria: Account;
  let carlos: Account;
  let andrea: Account;
  let fundId: string;

  beforeEach(async () => {
    app = await createTestApp();
    maria = await createAccount(app, 'maria');
    carlos = await createAccount(app, 'carlos');
    andrea = await createAccount(app, 'andrea');
    fundId = await createFund(app, maria);
  });

  afterEach(async () => {
    await app.close();
  });

  const path = () => `/funds/${fundId}/invitations`;
  const pending = async () => (await invite(app, maria, fundId, carlos).expect(201)).body.id;
  const respond = (account: Account, id: string, status: string) =>
    api(app, account.token).patch(`/invitations/${id}`, { status });

  describe('POST /funds/{fundId}/invitations', () => {
    it('invita por documento → 201 con Location y número enmascarado (FR-003)', async () => {
      const response = await invite(app, maria, fundId, carlos, ['beneficiary']).expect(201);

      expect(response.body).toMatchObject({
        fundId,
        fundName: 'Fondo familiar',
        status: 'pending',
        roles: ['beneficiary'],
        respondedAt: null,
        document: { maskedNumber: `****${carlos.documentNumber.slice(-4)}` },
      });
      expect(response.headers.location).toBe(`/api/v1/invitations/${response.body.id}`);
    });

    it.each([
      ['sin roles', { roles: undefined }],
      ['roles vacíos', { roles: [] }],
      ['país no admitido', { country: 'US' }],
      ['tipo ajeno al país', { documentType: 'DNI' }],
      ['número con formato inválido', { documentNumber: 'ABCDE' }],
      ['campo desconocido', { email: 'carlos@example.com' }],
    ])('rechaza %s → 422', async (_case, change) => {
      await api(app, maria.token)
        .post(path(), { ...carlos.document, roles: ['contributor'], ...change })
        .expect(422);
    });

    it('rechaza duplicada e integrante activo → 409', async () => {
      await pending();
      await invite(app, maria, fundId, carlos).expect(409);
      await join(app, maria, fundId, andrea);
      await invite(app, maria, fundId, andrea).expect(409);
    });

    it('exige ser administrador del fondo → 403, 404, 400, 401', async () => {
      await join(app, maria, fundId, carlos);

      await invite(app, carlos, fundId, andrea).expect(403);
      await invite(app, andrea, fundId, andrea).expect(404);
      const body = { ...andrea.document, roles: ['contributor'] };
      await api(app, maria.token).post('/funds/abc/invitations', body).expect(400);
      await api(app).post(path(), {}).expect(401);
    });
  });

  describe('GET /funds/{fundId}/invitations', () => {
    it('lista y filtra por estado → 200', async () => {
      await pending();

      const all = await api(app, maria.token).get(path()).expect(200);
      const accepted = await api(app, maria.token).get(`${path()}?status=accepted`).expect(200);

      expect(all.body.meta.total).toBe(1);
      expect(accepted.body.data).toEqual([]);
    });

    it('rechaza lo no permitido → 403, 404, 422, 400, 401', async () => {
      await join(app, maria, fundId, carlos);

      await api(app, carlos.token).get(path()).expect(403);
      await api(app, andrea.token).get(path()).expect(404);
      await api(app, maria.token).get(`${path()}?status=otro`).expect(422);
      await api(app, maria.token).get('/funds/abc/invitations').expect(400);
      await api(app).get(path()).expect(401);
    });
  });

  describe('GET /invitations', () => {
    it('muestra solo las pendientes dirigidas a mi documento → 200 (FR-004)', async () => {
      const id = await pending();

      const mine = await api(app, carlos.token).get('/invitations').expect(200);
      const other = await api(app, andrea.token).get('/invitations').expect(200);

      expect(mine.body.data.map((item: { id: string }) => item.id)).toEqual([id]);
      expect(mine.body.data[0].fundName).toBe('Fondo familiar');
      expect(JSON.stringify(mine.body)).not.toContain(maria.email);
      expect(other.body.data).toEqual([]);
    });

    it('rechaza paginación inválida y falta de sesión → 422, 401', async () => {
      await api(app, carlos.token).get('/invitations?limit=0').expect(422);
      await api(app).get('/invitations').expect(401);
    });
  });

  describe('PATCH /invitations/{invitationId}', () => {
    it('la persona invitada acepta y pasa a ver el fondo → 200 (Historia 1)', async () => {
      const id = await pending();
      await api(app, carlos.token).get(`/funds/${fundId}`).expect(404);

      const response = await respond(carlos, id, 'accepted').expect(200);

      expect(response.body.status).toBe('accepted');
      expect(response.body.fundName).toBe('Fondo familiar');
      expect(response.body.respondedAt).toEqual(expect.any(String));
      await api(app, carlos.token).get(`/funds/${fundId}`).expect(200);
    });

    it('la persona invitada rechaza → 200; no admite otra respuesta → 409', async () => {
      const id = await pending();

      await respond(carlos, id, 'rejected').expect(200);
      await respond(carlos, id, 'accepted').expect(409);
    });

    it('el administrador cancela → 200', async () => {
      const id = await pending();

      await respond(maria, id, 'cancelled').expect(200);
    });

    it('cada quien solo hace lo suyo → 403, 404', async () => {
      const id = await pending();

      await respond(maria, id, 'accepted').expect(403);
      await respond(carlos, id, 'cancelled').expect(403);
      await respond(andrea, id, 'accepted').expect(404);
      await respond(carlos, UNKNOWN_ID, 'accepted').expect(404);
    });

    it('una cuenta sin documento no acepta → 403 (009 FR-006)', async () => {
      const id = await pending();
      const token = await loginAsAdmin(app);

      await api(app, token).patch(`/invitations/${id}`, { status: 'accepted' }).expect(403);
    });

    it('rechaza cuerpo o id inválidos → 422, 400, 401', async () => {
      const id = await pending();

      await respond(carlos, id, 'expired').expect(422);
      await respond(carlos, 'abc', 'accepted').expect(400);
      await api(app).patch(`/invitations/${id}`, { status: 'accepted' }).expect(401);
    });

    it('el documento invitado no se puede corregir mientras esté en uso (009 FR-007)', async () => {
      await pending();

      await api(app, carlos.token)
        .put(`/users/${carlos.id}/document`, { ...carlos.document, documentNumber: '12345678' })
        .expect(409);
    });
  });
});
