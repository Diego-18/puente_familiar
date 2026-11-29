import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DOCUMENT_USAGE_PORT } from '../src/modules/users/document-usage.port';
import { bearer, createTestApp, documentAccount, loginAsAdmin } from './helpers';

describe('Documento propio (e2e, 009)', () => {
  let app: INestApplication;
  let token: string;
  let userId: string;
  const usage = { isInUse: jest.fn() };
  const document = { country: 'CO', documentType: 'CC', documentNumber: '20.000.001' };
  const correction = { ...document, documentNumber: '20000002' };

  beforeEach(async () => {
    usage.isInUse.mockReset().mockResolvedValue(false);
    app = await createTestApp((builder) =>
      builder.overrideProvider(DOCUMENT_USAGE_PORT).useValue(usage),
    );
    // El administrador inicial sirve como cuenta existente sin documento (FR-011).
    token = await loginAsAdmin(app);
    const current = await http().get('/api/v1/sessions/current').set(bearer(token)).expect(200);
    userId = current.body.user.id;
  });

  afterEach(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const put = (body: object = document, id = userId) =>
    http().put(`/api/v1/users/${id}/document`).set(bearer(token)).send(body);

  it('una cuenta sin documento inicia sesión, usa la app y lo registra → 200 (FR-006, FR-007)', async () => {
    const before = await http().get('/api/v1/sessions/current').set(bearer(token)).expect(200);
    expect(before.body.user.document).toBeNull();

    const response = await put().expect(200);

    expect(response.body.document).toEqual({
      country: 'CO',
      documentType: 'CC',
      maskedNumber: '****0001',
    });
    const after = await http().get('/api/v1/sessions/current').set(bearer(token)).expect(200);
    expect(after.body.user.document.maskedNumber).toBe('****0001');
  });

  it('una persona registrada corrige su documento → 200 (FR-007)', async () => {
    await http().post('/api/v1/registrations').send(documentAccount).expect(201);
    const session = await http()
      .post('/api/v1/sessions')
      .send({ email: documentAccount.email, password: documentAccount.password })
      .expect(201);
    token = session.body.accessToken;

    const response = await put(correction, session.body.user.id).expect(200);

    expect(response.body.document.maskedNumber).toBe('****0002');
  });

  it('409 al corregir un documento en uso (FR-007)', async () => {
    await put().expect(200);
    usage.isInUse.mockResolvedValue(true);

    const response = await put(correction).expect(409);

    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
  });

  it('401 sin sesión, 400 con UUID malformado y 403 sobre otra cuenta', async () => {
    await http().put(`/api/v1/users/${userId}/document`).send(document).expect(401);
    await put(document, 'no-es-uuid').expect(400);
    await put(document, '3f2b1c6e-8a4d-4e2f-9b7a-1c5d8e9f0a12').expect(403);
  });

  it('422 por formato, campos de más y documento de otra cuenta (FR-003, FR-005)', async () => {
    await http().post('/api/v1/registrations').send(documentAccount).expect(201);

    await put({ ...document, documentNumber: '12' }).expect(422);
    await put({ ...document, role: 'admin' }).expect(422);
    const taken = await put({
      ...document,
      documentNumber: documentAccount.documentNumber,
    }).expect(422);

    expect(taken.body.detail).toBe('No se pudo completar el registro');
    expect(taken.body).not.toHaveProperty('errors');
  });

  it('429 al superar 10 intentos por minuto (D11)', async () => {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await put({}).expect(422);
    }
    await put({}).expect(429);
  });
});
