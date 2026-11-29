import { INestApplication, Logger } from '@nestjs/common';
import request, { type Response } from 'supertest';
import { bearer, createTestApp, documentAccount, loginAsAdmin } from './helpers';

describe('Privacidad del documento (e2e, 009 FR-008, FR-009)', () => {
  let app: INestApplication;
  const logged: string[] = [];
  const { documentNumber: secret, password, email } = documentAccount;

  beforeEach(async () => {
    logged.length = 0;
    for (const level of ['log', 'warn', 'error', 'debug', 'verbose'] as const) {
      jest.spyOn(Logger.prototype, level).mockImplementation((...args: unknown[]) => {
        logged.push(args.map(String).join(' '));
      });
    }
    app = await createTestApp();
  });

  afterEach(async () => {
    await app.close();
    jest.restoreAllMocks();
  });

  it('el número completo no aparece en respuestas, errores ni logs', async () => {
    const http = () => request(app.getHttpServer());
    const register = (change: object = {}) =>
      http()
        .post('/api/v1/registrations')
        .send({ ...documentAccount, ...change });
    const responses: Response[] = [];

    const created = await register().expect(201);
    responses.push(created);
    responses.push(await register({ email: 'bob@example.com' }).expect(422));
    responses.push(await register({ documentNumber: `${secret}X` }).expect(422));
    responses.push(await register({ documentType: 'DNI' }).expect(422));
    responses.push(await register({ country: secret }).expect(422));
    responses.push(await register({ documentNumber: Number(secret) }).expect(422));
    responses.push(
      await http()
        .post('/api/v1/registrations')
        .set('Content-Type', 'application/json')
        .send(`{"documentNumber":"${secret}"`)
        .expect(400),
    );

    const session = await http().post('/api/v1/sessions').send({ email, password }).expect(201);
    const token = bearer(session.body.accessToken);
    responses.push(session);
    responses.push(await http().get('/api/v1/sessions/current').set(token).expect(200));
    responses.push(
      await http()
        .put(`/api/v1/users/${created.body.id}/document`)
        .set(token)
        .send({ country: 'CO', documentType: 'CC', documentNumber: secret })
        .expect(200),
    );
    const admin = bearer(await loginAsAdmin(app));
    responses.push(await http().get('/api/v1/users').set(admin).expect(200));
    responses.push(await http().get(`/api/v1/users/${created.body.id}`).set(admin).expect(200));

    for (const response of responses) {
      expect(response.text).not.toContain(secret);
      expect(JSON.stringify(response.headers)).not.toContain(secret);
    }
    // Sin esta comprobación la prueba pasaría aunque no se capturara ningún log.
    expect(logged.join('\n')).toContain('/api/v1/registrations');
    expect(logged.join('\n')).not.toContain(secret);
  });
});
