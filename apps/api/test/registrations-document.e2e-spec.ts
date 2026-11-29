import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { bearer, createTestApp, documentAccount, loginAsAdmin } from './helpers';

const REJECTED = 'No se pudo completar el registro';

describe('Registro con documento (e2e, 009)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    app = await createTestApp();
  });

  afterEach(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const register = (change: object = {}) =>
    http()
      .post('/api/v1/registrations')
      .send({ ...documentAccount, ...change });

  it('201 con el documento normalizado y enmascarado (FR-001, FR-003, FR-008)', async () => {
    const response = await register({ documentNumber: '7.777.123-456' }).expect(201);

    expect(response.body.document).toEqual({
      country: 'CO',
      documentType: 'CC',
      maskedNumber: '****3456',
    });
  });

  it('422 si falta cualquiera de los campos del documento (FR-001)', async () => {
    for (const field of ['country', 'documentType', 'documentNumber']) {
      const response = await register({ [field]: undefined }).expect(422);
      expect(response.body.errors.map((error: { field: string }) => error.field)).toContain(field);
    }
  });

  it('422 que explica el tipo ajeno al país y el formato inválido (FR-002, FR-003)', async () => {
    const type = await register({ documentType: 'DNI' }).expect(422);
    const format = await register({ documentNumber: '12AB' }).expect(422);

    expect(type.body.errors).toEqual([
      { field: 'documentType', message: 'Tipo de documento no admitido para el país' },
    ]);
    expect(format.body.errors).toEqual([
      { field: 'documentNumber', message: 'Debe tener entre 6 y 10 dígitos' },
    ]);
  });

  it('422 genérico ante un documento repetido, y no crea la cuenta (FR-004, FR-005)', async () => {
    await register().expect(201);

    const response = await register({ email: 'bob@example.com' }).expect(422);

    expect(response.body.detail).toBe(REJECTED);
    expect(response.body).not.toHaveProperty('errors');
    await http()
      .post('/api/v1/sessions')
      .send({ email: 'bob@example.com', password: documentAccount.password })
      .expect(401);
  });

  it('409 si se repite el correo (002-auth, FR-002)', async () => {
    await register().expect(201);

    await register({ documentNumber: '10000002' }).expect(409);
  });

  it('dos registros simultáneos con el mismo documento: uno se crea (NFR-002, SC-002)', async () => {
    const responses = await Promise.all([register(), register({ email: 'bob@example.com' })]);

    expect(responses.map((response) => response.status).sort()).toEqual([201, 422]);
    expect(responses.find((response) => response.status === 422)?.body.detail).toBe(REJECTED);
  });

  it('el alta por administrador queda sin documento y no lo acepta (FR-011)', async () => {
    const admin = await loginAsAdmin(app);
    const user = { email: 'carlos@example.com', name: 'Carlos' };

    const created = await http().post('/api/v1/users').set(bearer(admin)).send(user).expect(201);
    expect(created.body.document).toBeNull();

    await http()
      .post('/api/v1/users')
      .set(bearer(admin))
      .send({ ...user, email: 'otro@example.com', country: 'CO' })
      .expect(422);
  });
});
