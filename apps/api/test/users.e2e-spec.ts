import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/common/setup';
import { InMemoryUserRepository, USER_REPOSITORY } from '../src/modules/users/users.repository';

const UUID_V4_SOURCE = '[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
const UUID_V4 = new RegExp(`^${UUID_V4_SOURCE}$`, 'i');
const BASE = '/api/v1/users';

describe('Users API (e2e)', () => {
  let app: INestApplication;

  // Una app por caso: el repositorio en memoria (y el rate limit) no se arrastran.
  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(USER_REPOSITORY)
      .useClass(InMemoryUserRepository)
      .compile();

    app = moduleRef.createNestApplication({ bodyParser: false });
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  const createUser = async (email = 'ana@example.com', name = 'Ana López') => {
    const response = await request(app.getHttpServer())
      .post(BASE)
      .send({ email, name })
      .expect(201);
    return response.body.id as string;
  };

  it('POST /users → 201 con Location, cuerpo del recurso y X-Request-Id (FR-001, FR-009)', async () => {
    const response = await request(app.getHttpServer())
      .post(BASE)
      .send({ email: 'ana@example.com', name: 'Ana López' })
      .expect(201);

    expect(response.headers.location).toMatch(new RegExp(`^${BASE}/${UUID_V4_SOURCE}$`, 'i'));
    expect(response.headers['x-request-id']).toBeDefined();
    expect(response.body).toMatchObject({
      email: 'ana@example.com',
      name: 'Ana López',
      role: 'member',
    });
    expect(response.body.id).toMatch(UUID_V4);
  });

  it('POST /users duplicado → 409 Problem Details (FR-002, FR-009)', async () => {
    await createUser('dup@example.com');

    const response = await request(app.getHttpServer())
      .post(BASE)
      .send({ email: 'DUP@example.com', name: 'Otro' })
      .expect(409);

    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(response.body).toMatchObject({ status: 409, title: 'Conflict', type: 'about:blank' });
    expect(response.body.requestId).toBeDefined();
  });

  it('POST /users inválido → 422 con errores por campo (FR-008)', async () => {
    const response = await request(app.getHttpServer())
      .post(BASE)
      .send({ email: 'no-es-email', name: 'A' })
      .expect(422);

    expect(response.body.title).toBe('Unprocessable Entity');
    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'email' }),
        expect.objectContaining({ field: 'name' }),
      ]),
    );
  });

  it('POST /users con campo desconocido → 422 (whitelist estricta)', async () => {
    await request(app.getHttpServer())
      .post(BASE)
      .send({ email: 'strict@example.com', name: 'Strict', admin: true })
      .expect(422);
  });

  it('GET /users → 200 con data y meta de paginación (FR-003)', async () => {
    await createUser('page1@example.com', 'Uno');
    await createUser('page2@example.com', 'Dos');

    const response = await request(app.getHttpServer()).get(`${BASE}?page=1&limit=1`).expect(200);

    expect(response.body.data).toHaveLength(1);
    expect(response.body.meta).toMatchObject({ page: 1, limit: 1, total: 2, totalPages: 2 });
  });

  it('GET /users filtra por role y búsqueda (FR-003)', async () => {
    await createUser('findme@example.com', 'Ana Especial');
    await createUser('other@example.com', 'Bob');

    const response = await request(app.getHttpServer())
      .get(`${BASE}?role=member&search=especial`)
      .expect(200);

    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].email).toBe('findme@example.com');
  });

  it('GET /users?page=0 → 422 y GET /users?limit=101 → 422', async () => {
    await request(app.getHttpServer()).get(`${BASE}?page=0`).expect(422);
    await request(app.getHttpServer()).get(`${BASE}?limit=101`).expect(422);
  });

  it('GET /users/:id → 200; UUID malformado → 400; inexistente → 404 (FR-004)', async () => {
    const id = await createUser('getone@example.com');

    await request(app.getHttpServer()).get(`${BASE}/${id}`).expect(200);
    await request(app.getHttpServer()).get(`${BASE}/no-es-uuid`).expect(400);
    await request(app.getHttpServer())
      .get(`${BASE}/9f1c7f3e-5b2a-4c8d-9e1f-2a3b4c5d6e7f`)
      .expect(404);
  });

  it('PUT /users/:id → 200 reemplazando la representación (FR-005)', async () => {
    const id = await createUser('put@example.com');
    const before = await request(app.getHttpServer()).get(`${BASE}/${id}`).expect(200);

    const response = await request(app.getHttpServer())
      .put(`${BASE}/${id}`)
      .send({ email: 'put@example.com', name: 'Nombre Nuevo', role: 'admin' })
      .expect(200);

    expect(response.body).toMatchObject({ role: 'admin', name: 'Nombre Nuevo' });
    expect(response.body.createdAt).toBe(before.body.createdAt);
  });

  it('PATCH /users/:id → 200 parcial; cuerpo vacío → 422 (FR-006, FR-008)', async () => {
    const id = await createUser('patch@example.com');
    const before = await request(app.getHttpServer()).get(`${BASE}/${id}`).expect(200);

    const response = await request(app.getHttpServer())
      .patch(`${BASE}/${id}`)
      .send({ name: 'Solo nombre' })
      .expect(200);

    expect(response.body.name).toBe('Solo nombre');
    expect(response.body.email).toBe(before.body.email);
    await request(app.getHttpServer()).patch(`${BASE}/${id}`).send({}).expect(422);
  });

  it('DELETE /users/:id → 204 sin cuerpo; repetir → 404 (FR-007)', async () => {
    const id = await createUser('delete@example.com');

    const deleted = await request(app.getHttpServer()).delete(`${BASE}/${id}`).expect(204);
    expect(deleted.text).toBe('');
    await request(app.getHttpServer()).delete(`${BASE}/${id}`).expect(404);
  });

  it.each(['name', 'email', 'role'])(
    'PATCH /users/:id con %s null → 422 sin modificar el recurso (FR-006, FR-008)',
    async (field) => {
      const id = await createUser(`null-${field}@example.com`);
      const before = await request(app.getHttpServer()).get(`${BASE}/${id}`).expect(200);

      const response = await request(app.getHttpServer())
        .patch(`${BASE}/${id}`)
        .send({ [field]: null })
        .expect(422);

      expect(response.body.errors).toEqual(
        expect.arrayContaining([expect.objectContaining({ field })]),
      );
      const after = await request(app.getHttpServer()).get(`${BASE}/${id}`).expect(200);
      expect(after.body).toEqual(before.body);
    },
  );

  it('POST /users con role null → 422 (FR-008)', async () => {
    await request(app.getHttpServer())
      .post(BASE)
      .send({ email: 'null-create@example.com', name: 'Nula', role: null })
      .expect(422);
  });

  it('POST, PUT y PATCH con nombre en blanco → 422 (FR-008)', async () => {
    const id = await createUser('blank@example.com');
    const blank = { email: 'blank2@example.com', name: '     ', role: 'member' };

    await request(app.getHttpServer()).post(BASE).send(blank).expect(422);
    await request(app.getHttpServer()).put(`${BASE}/${id}`).send(blank).expect(422);
    await request(app.getHttpServer())
      .patch(`${BASE}/${id}`)
      .send({ name: blank.name })
      .expect(422);
  });

  it('POST /users con cuerpo mayor que BODY_LIMIT → 413 Problem Details (FR-009)', async () => {
    const response = await request(app.getHttpServer())
      .post(BASE)
      .send({ email: 'big@example.com', name: 'x'.repeat(1_100_000) })
      .expect(413);

    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(response.body).toMatchObject({ status: 413, title: 'Payload Too Large' });
  });

  it('GET /health/ready responde fuera del prefijo de la API', async () => {
    const response = await request(app.getHttpServer()).get('/health/ready').expect(200);
    expect(response.body).toMatchObject({ status: 'ok' });
  });
});
