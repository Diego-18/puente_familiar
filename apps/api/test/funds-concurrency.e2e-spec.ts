import type { INestApplication } from '@nestjs/common';
import {
  api,
  createAccount,
  createFund,
  createFundsApp,
  invite,
  join,
  memberId,
  randomDocumentNumber,
  useDatabase,
  type Account,
} from './funds-helpers';

describe(`Concurrencia de fondos (e2e, 004, ${useDatabase ? 'PostgreSQL' : 'memoria'})`, () => {
  jest.setTimeout(useDatabase ? 120_000 : 15_000);

  let app: INestApplication;
  let maria: Account;
  let carlos: Account;
  let fundId: string;

  beforeEach(async () => {
    app = await createFundsApp();
    maria = await createAccount(app, 'maria');
    carlos = await createAccount(app, 'carlos');
    fundId = await createFund(app, maria);
  });

  afterEach(async () => {
    await app.close();
  });

  const members = async (viewer: Account) =>
    (await api(app, viewer.token).get(`/funds/${fundId}/members`)).body;

  it('el documento queda en uso mientras haya invitación o membresía (009 FR-007)', async () => {
    const correct = () =>
      api(app, carlos.token).put(`/users/${carlos.id}/document`, {
        ...carlos.document,
        documentNumber: randomDocumentNumber(),
      });
    await invite(app, maria, fundId, carlos).expect(201);
    await correct().expect(409);

    const mine = await api(app, carlos.token).get('/invitations').expect(200);
    await api(app, carlos.token)
      .patch(`/invitations/${mine.body.data[0].id}`, { status: 'accepted' })
      .expect(200);
    await correct().expect(409);

    const member = await memberId(app, maria, fundId, carlos);
    await api(app, maria.token).delete(`/funds/${fundId}/members/${member}`).expect(204);
    await correct().expect(200);
  });

  it('dos administradores que se retiran a la vez: uno queda (FR-006, R2)', async () => {
    const carlosMember = await join(app, maria, fundId, carlos, ['administrator']);
    const mariaMember = await memberId(app, maria, fundId, maria);
    const leave = (account: Account, member: string) =>
      api(app, account.token).delete(`/funds/${fundId}/members/${member}`);

    const [first, second] = await Promise.all([
      leave(maria, mariaMember),
      leave(carlos, carlosMember),
    ]);

    expect([first.status, second.status].sort()).toEqual([204, 409]);
    const remaining = await members(first.status === 204 ? carlos : maria);
    expect(remaining.meta.total).toBe(1);
    expect(remaining.data[0].roles).toContain('administrator');
  });

  it('dos administradores que se degradan entre sí: solo uno lo logra (FR-006)', async () => {
    const carlosMember = await join(app, maria, fundId, carlos, ['administrator']);
    const mariaMember = await memberId(app, maria, fundId, maria);
    const demote = (account: Account, member: string) =>
      api(app, account.token).patch(`/funds/${fundId}/members/${member}`, {
        roles: ['contributor'],
      });

    const responses = await Promise.all([demote(maria, carlosMember), demote(carlos, mariaMember)]);

    // Quien pierde ya no es administrador cuando le toca el turno.
    expect(responses.map((response) => response.status).sort()).toEqual([200, 403]);
    const { data } = await members(maria);
    const admins = (data as { roles: string[] }[]).filter((member) =>
      member.roles.includes('administrator'),
    );
    expect(admins).toHaveLength(1);
  });

  it('dos invitaciones simultáneas al mismo documento: queda una (FR-003, R3)', async () => {
    const responses = await Promise.all([
      invite(app, maria, fundId, carlos),
      invite(app, maria, fundId, carlos),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    const list = await api(app, maria.token).get(`/funds/${fundId}/invitations`).expect(200);
    expect(list.body.meta.total).toBe(1);
  });
});
