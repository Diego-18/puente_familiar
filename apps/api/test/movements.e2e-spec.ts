import request from 'supertest';
import { createFamily, reverse, type Family } from './contributions-helpers';
import {
  api,
  createAccount,
  createFundsApp,
  invite,
  memberId,
  UNKNOWN_ID,
  useDatabase,
} from './funds-helpers';
import { decide, disburse, fundFamily, requestWithdrawal } from './withdrawals-helpers';

const PROBLEM = /application\/problem\+json/;
const IN_USD = { usdAmountMinor: 5_000, deliveryCurrency: 'USD' };

interface Movement {
  type: string;
  actorId: string;
  occurredAt: string;
}

/** Solo en USD: contra una base real no se capturan tasas sintéticas. */
describe(`Historial de movimientos (e2e, 008, ${useDatabase ? 'PostgreSQL' : 'memoria'})`, () => {
  jest.setTimeout(useDatabase ? 120_000 : 15_000);

  let family: Family;
  let withdrawalId: string;

  beforeEach(async () => {
    family = await fundFamily(await createFamily(await createFundsApp()));
    const { body } = await requestWithdrawal(family, family.andrea, IN_USD).expect(201);
    withdrawalId = body.id;
    await decide(family, family.maria, withdrawalId).expect(200);
    await disburse(family, family.maria, withdrawalId).expect(201);
  });

  afterEach(async () => {
    await family.app.close();
  });

  const history = (token?: string, query = '') =>
    api(family.app, token).get(`/funds/${family.fundId}/movements${query}`);
  const typesOf = (movements: Movement[]) => movements.map((movement) => movement.type);

  it('muestra cada movimiento en orden de fecha, con quién y cuánto → 200 (FR-001, FR-002)', async () => {
    const { body } = await history(family.maria.token).expect(200);

    expect(typesOf(body.data).slice(0, 4)).toEqual([
      'withdrawal.disbursed',
      'withdrawal.approved',
      'withdrawal.requested',
      'contribution.created',
    ]);
    expect(body.meta).toEqual({ page: 1, limit: 20, total: 9, totalPages: 1 });
    expect(body.data[0]).toEqual({
      id: expect.any(String),
      type: 'withdrawal.disbursed',
      actorId: family.maria.id,
      occurredAt: expect.any(String),
      referenceId: withdrawalId,
      summary: { usdAmountMinor: 5_000, currency: 'USD', simulated: true },
    });
  });

  it('SC-001: todas las operaciones de 004 a 007 generan su movimiento', async () => {
    const { app, maria, carlos, andrea, fundId } = family;
    const [contribution] = (
      await api(app, maria.token).get(`/funds/${fundId}/contributions`).expect(200)
    ).body.data;
    // El aporte inicial ya respalda un desembolso: se necesita saldo libre para anularlo.
    await api(app, carlos.token)
      .post(`/funds/${fundId}/contributions`, { amountMinor: 30_000, currency: 'USD' })
      .set('Idempotency-Key', '44444444-4444-4444-8444-444444444444')
      .expect(201);
    await reverse(family, carlos, contribution.id).expect(201);

    const rejected = await requestWithdrawal(family, andrea, IN_USD).expect(201);
    await decide(family, maria, rejected.body.id, {
      status: 'rejected',
      reason: 'Falta el soporte',
    }).expect(200);
    const cancelled = await requestWithdrawal(family, andrea, IN_USD).expect(201);
    await decide(family, andrea, cancelled.body.id, { status: 'cancelled' }).expect(200);

    const carlosMember = await memberId(app, maria, fundId, carlos);
    await api(app, maria.token)
      .patch(`/funds/${fundId}/members/${carlosMember}`, { roles: ['beneficiary'] })
      .expect(200);
    await api(app, maria.token).delete(`/funds/${fundId}/members/${carlosMember}`).expect(204);

    for (const status of ['rejected', 'cancelled']) {
      const guest = await createAccount(app, 'invitada');
      const sent = await invite(app, maria, fundId, guest).expect(201);
      const responder = status === 'rejected' ? guest : maria;
      await api(app, responder.token).patch(`/invitations/${sent.body.id}`, { status }).expect(200);
    }

    const { body } = await history(maria.token, '?limit=100').expect(200);

    expect(new Set(typesOf(body.data))).toEqual(
      new Set([
        'fund.created',
        'member.roles_changed',
        'member.removed',
        'invitation.created',
        'invitation.accepted',
        'invitation.rejected',
        'invitation.cancelled',
        'contribution.created',
        'contribution.reversed',
        'withdrawal.requested',
        'withdrawal.approved',
        'withdrawal.rejected',
        'withdrawal.cancelled',
        'withdrawal.disbursed',
      ]),
    );
    // Ningún documento completo sale en el historial.
    expect(JSON.stringify(body)).not.toContain(carlos.documentNumber);
  });

  it('cada integrante ve solo lo suyo (FR-005, SC-002)', async () => {
    const andrea = (await history(family.andrea.token).expect(200)).body;
    const carlos = (await history(family.carlos.token).expect(200)).body;

    expect(typesOf(andrea.data)).toEqual([
      'withdrawal.disbursed',
      'withdrawal.approved',
      'withdrawal.requested',
      'invitation.accepted',
    ]);
    expect(typesOf(carlos.data)).toEqual(['contribution.created', 'invitation.accepted']);
    expect(carlos.meta.total).toBe(2);
  });

  it('filtra por tipo y rango de fechas, con paginación (FR-004)', async () => {
    const byType = await history(family.maria.token, '?type=withdrawal.requested').expect(200);
    expect(typesOf(byType.body.data)).toEqual(['withdrawal.requested']);

    const [{ occurredAt }] = byType.body.data as Movement[];
    const at = encodeURIComponent(occurredAt);
    const byDate = await history(family.maria.token, `?from=${at}&to=${at}`).expect(200);
    expect(typesOf(byDate.body.data)).toContain('withdrawal.requested');

    const paged = await history(family.maria.token, '?page=2&limit=4').expect(200);
    expect(paged.body.data).toHaveLength(4);
    expect(paged.body.meta).toEqual({ page: 2, limit: 4, total: 9, totalPages: 3 });
  });

  it.each([
    '?type=withdrawal.created',
    '?from=ayer',
    '?to=2026-11-28',
    '?limit=101',
    '?page=0',
    '?actorId=1',
  ])('filtro inválido %s → 422', async (query) => {
    const response = await history(family.maria.token, query).expect(422);

    expect(response.headers['content-type']).toMatch(PROBLEM);
  });

  it('sin sesión → 401; sin membresía o fondo ajeno → 404; id malformado → 400', async () => {
    const outsider = await createAccount(family.app, 'externa');

    await history().expect(401);
    await history(outsider.token).expect(404);
    await api(family.app, family.maria.token).get(`/funds/${UNKNOWN_ID}/movements`).expect(404);
    await api(family.app, family.maria.token).get('/funds/abc/movements').expect(400);
  });

  it('FR-003: no hay forma de escribir ni borrar el historial → 404', async () => {
    const client = api(family.app, family.maria.token);
    const path = `/funds/${family.fundId}/movements`;

    await client.post(path, {}).expect(404);
    await client.delete(path).expect(404);
  });

  it('Swagger declara las mismas respuestas que el contrato', async () => {
    const { body } = await request(family.app.getHttpServer()).get('/api/docs-json').expect(200);
    const operation = body.paths['/api/v1/funds/{fundId}/movements'];

    expect(Object.keys(operation)).toEqual(['get']);
    expect(Object.keys(operation.get.responses).sort()).toEqual([
      '200',
      '400',
      '401',
      '404',
      '422',
    ]);
  });
});
