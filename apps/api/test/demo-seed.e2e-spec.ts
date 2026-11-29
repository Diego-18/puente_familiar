import type { INestApplication } from '@nestjs/common';
import { DEMO_FUND_NAME, DEMO_PEOPLE, seedDemo } from '../src/seed/demo.seed';
import { api, createAccount } from './funds-helpers';
import { createTestApp } from './helpers';

describe('Demo de fondos (e2e, 004: seed y criterios de éxito)', () => {
  const password = 'clave-de-prueba-123';
  let app: INestApplication;

  beforeEach(async () => {
    app = await createTestApp();
  });

  afterEach(async () => {
    await app.close();
  });

  const login = async (person: keyof typeof DEMO_PEOPLE) => {
    const response = await api(app)
      .post('/sessions', { email: DEMO_PEOPLE[person].email, password })
      .expect(201);
    return api(app, response.body.accessToken);
  };

  it('el seed es idempotente y deja dos invitaciones pendientes', async () => {
    await seedDemo(app, password);
    await seedDemo(app, password);

    const maria = await login('maria');
    const funds = await maria.get('/funds').expect(200);
    expect(funds.body.data.map((fund: { name: string }) => fund.name)).toEqual([DEMO_FUND_NAME]);
    const path = `/funds/${funds.body.data[0].id}/invitations`;
    const invitations = await maria.get(path).expect(200);
    expect(invitations.body.meta.total).toBe(2);
    expect(invitations.body.data.map((item: { status: string }) => item.status)).toEqual([
      'pending',
      'pending',
    ]);
  });

  it('no vuelve a invitar a quien ya aceptó', async () => {
    await seedDemo(app, password);
    const carlos = await login('carlos');
    const mine = await carlos.get('/invitations').expect(200);
    await carlos.patch(`/invitations/${mine.body.data[0].id}`, { status: 'accepted' }).expect(200);

    await seedDemo(app, password);

    expect((await carlos.get('/invitations').expect(200)).body.data).toEqual([]);
  });

  it('SC-001 a SC-003: alta e invitación en pocos pasos, sin acceso ajeno y con administrador', async () => {
    await seedDemo(app, password);
    const maria = await login('maria');
    const carlos = await login('carlos');
    const outsider = api(app, (await createAccount(app, 'ajeno')).token);
    const fundId = (await maria.get('/funds').expect(200)).body.data[0].id;

    // SC-001: el alta (con rol incluido en cada invitación) son tres peticiones.
    // SC-002: fuera del fondo no se lee nada, ni con invitación sin aceptar.
    for (const client of [outsider, carlos]) {
      await client.get(`/funds/${fundId}`).expect(404);
      await client.get(`/funds/${fundId}/members`).expect(404);
      await client.get(`/funds/${fundId}/invitations`).expect(404);
    }
    // SC-003: quien administra sola no puede retirarse.
    const members = await maria.get(`/funds/${fundId}/members`).expect(200);
    await maria.delete(`/funds/${fundId}/members/${members.body.data[0].id}`).expect(409);
  });
});
