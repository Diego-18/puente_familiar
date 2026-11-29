import request from 'supertest';
import { createFamily, type Family } from './contributions-helpers';
import { api, createFundsApp, UNKNOWN_ID, useDatabase } from './funds-helpers';
import { decide, fundFamily, requestWithdrawal } from './withdrawals-helpers';

const PROBLEM = /application\/problem\+json/;
const IN_USD = { usdAmountMinor: 5_000, deliveryCurrency: 'USD' };

describe(`Avisos (e2e, 008, ${useDatabase ? 'PostgreSQL' : 'memoria'})`, () => {
  jest.setTimeout(useDatabase ? 120_000 : 15_000);

  let family: Family;

  beforeEach(async () => {
    family = await fundFamily(await createFamily(await createFundsApp()));
    const { body } = await requestWithdrawal(family, family.andrea, IN_USD).expect(201);
    await decide(family, family.maria, body.id).expect(200);
  });

  afterEach(async () => {
    await family.app.close();
  });

  const inbox = (token?: string, query = '') =>
    api(family.app, token).get(`/notifications${query}`);
  const unread = async (token: string) =>
    (await api(family.app, token).get('/notifications/unread-count').expect(200)).body;
  const markRead = (token: string | undefined, id: string, body: object = { read: true }) =>
    api(family.app, token).patch(`/notifications/${id}`, body);

  it('la beneficiaria recibe el estado nuevo de su solicitud → 200 (FR-006, SC-003)', async () => {
    const { body } = await inbox(family.andrea.token).expect(200);

    expect(body.meta).toEqual({ page: 1, limit: 20, total: 2, totalPages: 1 });
    expect(body.data[0]).toEqual({
      id: expect.any(String),
      fundId: family.fundId,
      type: 'withdrawal.approved',
      message: 'Tu solicitud de retiro fue aprobada',
      createdAt: expect.any(String),
      read: false,
    });
    expect(body.data[1].type).toBe('invitation.created');
  });

  it('la administradora recibe las solicitudes nuevas y nadie ve avisos ajenos', async () => {
    const maria = (await inbox(family.maria.token).expect(200)).body;
    const carlos = (await inbox(family.carlos.token).expect(200)).body;

    expect(maria.data.map((item: { type: string }) => item.type)).toEqual(['withdrawal.requested']);
    expect(carlos.data.map((item: { type: string }) => item.type)).toEqual(['invitation.created']);
  });

  it('marcar como leído baja el contador y es repetible → 200 (FR-007)', async () => {
    const { token } = family.andrea;
    const [first] = (await inbox(token).expect(200)).body.data;
    await expect(unread(token)).resolves.toEqual({ unread: 2 });

    const response = await markRead(token, first.id).expect(200);
    expect(response.body).toEqual({ ...first, read: true });
    await markRead(token, first.id).expect(200);

    await expect(unread(token)).resolves.toEqual({ unread: 1 });
    const pending = (await inbox(token, '?unreadOnly=true').expect(200)).body;
    expect(pending.meta.total).toBe(1);
    expect((await inbox(token, '?unreadOnly=false').expect(200)).body.meta.total).toBe(2);
  });

  it('el aviso de otra persona o inexistente → 404', async () => {
    const [mine] = (await inbox(family.andrea.token).expect(200)).body.data;

    const response = await markRead(family.carlos.token, mine.id).expect(404);
    expect(response.headers['content-type']).toMatch(PROBLEM);
    await markRead(family.andrea.token, UNKNOWN_ID).expect(404);
    await expect(unread(family.andrea.token)).resolves.toEqual({ unread: 2 });
  });

  it.each([{}, { read: false }, { read: 'true' }, { read: true, message: 'otro' }])(
    'cuerpo inválido %j → 422',
    async (body) => {
      const [mine] = (await inbox(family.andrea.token).expect(200)).body.data;

      await markRead(family.andrea.token, mine.id, body).expect(422);
    },
  );

  it.each(['?unreadOnly=quizas', '?limit=101', '?page=0', '?userId=1'])(
    'consulta inválida %s → 422',
    async (query) => {
      await inbox(family.andrea.token, query).expect(422);
    },
  );

  it('sin sesión → 401 en las tres operaciones; id malformado → 400', async () => {
    await inbox().expect(401);
    await api(family.app).get('/notifications/unread-count').expect(401);
    await markRead(undefined, UNKNOWN_ID).expect(401);
    await markRead(family.andrea.token, 'abc').expect(400);
  });

  it('Swagger declara las mismas respuestas que el contrato', async () => {
    const { body } = await request(family.app.getHttpServer()).get('/api/docs-json').expect(200);
    const responses = (path: string, method: string) =>
      Object.keys(body.paths[`/api/v1${path}`][method].responses).sort();

    expect(responses('/notifications', 'get')).toEqual(['200', '401', '422']);
    expect(responses('/notifications/unread-count', 'get')).toEqual(['200', '401']);
    expect(responses('/notifications/{notificationId}', 'patch')).toEqual([
      '200',
      '400',
      '401',
      '404',
      '422',
    ]);
  });
});
