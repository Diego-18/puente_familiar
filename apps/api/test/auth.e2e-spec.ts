import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { bearer, createTestApp, loginAsAdmin } from './helpers';

describe('Auth API (e2e)', () => {
  let app: INestApplication;
  const password = 'clave-de-prueba-123';
  const account = { email: 'ana@example.com', name: 'Ana López', password };

  beforeEach(async () => {
    app = await createTestApp();
  });

  afterEach(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const register = () => http().post('/api/v1/registrations').send(account);
  const login = async () => {
    const response = await http()
      .post('/api/v1/sessions')
      .send({ email: account.email, password })
      .expect(201);
    return response.body.accessToken as string;
  };

  it('POST /registrations → 201 member, sin contraseña en la respuesta (FR-001, NFR-001)', async () => {
    const response = await register().expect(201);

    expect(response.body).toMatchObject({ email: account.email, role: 'member' });
    expect(response.headers.location).toBe(`/api/v1/users/${response.body.id}`);
    expect(JSON.stringify(response.body)).not.toMatch(/password/i);
  });

  it('POST /registrations duplicado → 409 (FR-002)', async () => {
    await register().expect(201);
    await register().expect(409);
  });

  it('POST /registrations rechaza rol y contraseñas fuera de rango → 422 (FR-001, FR-003)', async () => {
    for (const invalid of [
      { ...account, role: 'admin' },
      { ...account, password: 'corta12' },
      { ...account, password: 'x'.repeat(129) },
      { email: account.email, name: account.name },
    ]) {
      await http().post('/api/v1/registrations').send(invalid).expect(422);
    }
  });

  it('POST /sessions → 201 con token Bearer y expiración (FR-004)', async () => {
    await register().expect(201);

    const response = await http()
      .post('/api/v1/sessions')
      .send({ email: account.email, password })
      .expect(201);

    expect(response.body).toMatchObject({ tokenType: 'Bearer', user: { role: 'member' } });
    expect(Date.parse(response.body.expiresAt)).toBeGreaterThan(Date.now());
    expect(response.headers.location).toBe('/api/v1/sessions/current');
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it('POST /sessions con credenciales erróneas → 401 genérico; cuerpo inválido → 422 (FR-005)', async () => {
    await register().expect(201);

    const wrong = await http()
      .post('/api/v1/sessions')
      .send({ email: account.email, password: 'otra-clave-123' })
      .expect(401);
    const unknown = await http()
      .post('/api/v1/sessions')
      .send({ email: 'nadie@example.com', password })
      .expect(401);

    expect(wrong.body.detail).toBe(unknown.body.detail);
    await http().post('/api/v1/sessions').send({ email: account.email }).expect(422);
  });

  it('GET y DELETE /sessions/current consultan y revocan la sesión (FR-006)', async () => {
    await register().expect(201);
    const token = await login();

    const current = await http().get('/api/v1/sessions/current').set(bearer(token)).expect(200);
    expect(current.body.user.email).toBe(account.email);
    expect(current.body).not.toHaveProperty('accessToken');

    await http().delete('/api/v1/sessions/current').set(bearer(token)).expect(204);
    await http().get('/api/v1/sessions/current').set(bearer(token)).expect(401);
  });

  it('sin credencial válida → 401 Problem Details con WWW-Authenticate (FR-007)', async () => {
    const attempts = [
      () => http().get('/api/v1/sessions/current'),
      () => http().delete('/api/v1/sessions/current'),
      () => http().get('/api/v1/users'),
      () => http().post('/api/v1/users').send({ email: 'x@example.com', name: 'Equis' }),
      () => http().get('/api/v1/users').set(bearer('token-desconocido')),
      () => http().get('/api/v1/users').set({ Authorization: 'Basic abc' }),
    ];

    for (const attempt of attempts) {
      const response = await attempt().expect(401);
      expect(response.headers['www-authenticate']).toBe('Bearer');
      expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    }
  });

  it('un member recibe 403 en /users; al ascenderlo obtiene acceso (FR-008)', async () => {
    const { body: member } = await register().expect(201);
    const token = await login();

    await http().get('/api/v1/users').set(bearer(token)).expect(403);
    await http().delete(`/api/v1/users/${member.id}`).set(bearer(token)).expect(403);

    const admin = await loginAsAdmin(app);
    await http()
      .patch(`/api/v1/users/${member.id}`)
      .set(bearer(admin))
      .send({ role: 'admin' })
      .expect(200);

    await http().get('/api/v1/users').set(bearer(token)).expect(200);
  });

  it('las sondas de salud son públicas (FR-007)', async () => {
    for (const path of ['/health', '/health/live', '/health/ready']) {
      await http().get(path).expect(200);
    }
  });

  it.each(['/api/v1/registrations', '/api/v1/sessions'])(
    'POST %s limita a 10 peticiones por minuto → 429 (FR-010)',
    async (path) => {
      for (let attempt = 0; attempt < 10; attempt += 1) {
        await http().post(path).send({}).expect(422);
      }
      await http().post(path).send({}).expect(429);
    },
  );
});
