import type { INestApplication } from '@nestjs/common';
import {
  api,
  createAccount,
  createFund,
  createFundsApp,
  join,
  memberId,
  UNKNOWN_ID,
  type Account,
  useDatabase,
} from './funds-helpers';

describe('Integrantes (e2e, 004)', () => {
  jest.setTimeout(useDatabase ? 120_000 : 15_000);

  let app: INestApplication;
  let maria: Account;
  let carlos: Account;
  let andrea: Account;
  let fundId: string;
  let carlosMember: string;
  let mariaMember: string;

  beforeEach(async () => {
    app = await createFundsApp();
    maria = await createAccount(app, 'maria');
    carlos = await createAccount(app, 'carlos');
    andrea = await createAccount(app, 'andrea');
    fundId = await createFund(app, maria);
    carlosMember = await join(app, maria, fundId, carlos);
    mariaMember = await memberId(app, maria, fundId, maria);
  });

  afterEach(async () => {
    await app.close();
  });

  const path = (id = '') => `/funds/${fundId}/members${id && `/${id}`}`;

  describe('GET /funds/{fundId}/members', () => {
    it('lista integrantes con roles y documento enmascarado → 200 (FR-007, FR-011)', async () => {
      const response = await api(app, carlos.token).get(path()).expect(200);

      expect(response.body.meta.total).toBe(2);
      expect(response.body.data).toContainEqual({
        id: carlosMember,
        fundId,
        userId: carlos.id,
        name: 'carlos',
        roles: ['contributor'],
        permissions: {
          canContribute: true,
          canRequestWithdrawal: false,
          canApproveWithdrawal: false,
          canViewIndividualContributions: false,
        },
        document: {
          country: 'CO',
          documentType: 'CC',
          maskedNumber: `****${carlos.documentNumber.slice(-4)}`,
        },
        joinedAt: expect.any(String),
      });
    });

    it('oculta el fondo a quien no pertenece → 404 (FR-008)', async () => {
      await api(app, andrea.token).get(path()).expect(404);
    });

    it('rechaza paginación inválida e id malformado → 422, 400', async () => {
      await api(app, maria.token).get(`${path()}?page=0`).expect(422);
      await api(app, maria.token).get('/funds/abc/members').expect(400);
      await api(app).get(path()).expect(401);
    });
  });

  describe('PATCH /funds/{fundId}/members/{memberId}', () => {
    it('cambia roles y permisos → 200 (FR-005, FR-006)', async () => {
      const response = await api(app, maria.token)
        .patch(path(carlosMember), {
          roles: ['contributor', 'beneficiary'],
          permissions: { canViewIndividualContributions: true },
        })
        .expect(200);

      expect(response.body.name).toBe('carlos');
      expect(response.body.roles).toEqual(['contributor', 'beneficiary']);
      expect(response.body.permissions).toEqual({
        canContribute: true,
        canRequestWithdrawal: true,
        canApproveWithdrawal: false,
        canViewIndividualContributions: true,
      });
    });

    it.each([
      ['cuerpo vacío', {}],
      ['lista de roles vacía', { roles: [] }],
      ['rol repetido', { roles: ['contributor', 'contributor'] }],
      ['rol desconocido', { roles: ['owner'] }],
      ['roles nulos', { roles: null }],
      ['permisos vacíos', { permissions: {} }],
      ['permiso no booleano', { permissions: { canContribute: 'si' } }],
      ['permiso desconocido', { permissions: { canDelete: true } }],
      ['aprobar sin ser administrador', { permissions: { canApproveWithdrawal: true } }],
    ])('rechaza %s → 422', async (_case, body) => {
      await api(app, maria.token).patch(path(carlosMember), body).expect(422);
    });

    it('solo el administrador cambia roles → 403 (NFR-001)', async () => {
      await api(app, carlos.token)
        .patch(path(carlosMember), { roles: ['administrator'] })
        .expect(403);
    });

    it('no deja el fondo sin administrador → 409', async () => {
      await api(app, maria.token)
        .patch(path(mariaMember), { roles: ['contributor'] })
        .expect(409);
    });

    it('responde por integrante inexistente, ajeno o id malformado', async () => {
      const body = { roles: ['beneficiary'] };
      await api(app, maria.token).patch(path(UNKNOWN_ID), body).expect(404);
      await api(app, andrea.token).patch(path(carlosMember), body).expect(404);
      await api(app, maria.token).patch(path('abc'), body).expect(400);
      await api(app).patch(path(carlosMember), body).expect(401);
    });
  });

  describe('DELETE /funds/{fundId}/members/{memberId}', () => {
    it('retira al integrante, que deja de ver el fondo → 204 (FR-009)', async () => {
      await api(app, maria.token).delete(path(carlosMember)).expect(204);

      await api(app, carlos.token).get(`/funds/${fundId}`).expect(404);
      await api(app, maria.token).delete(path(carlosMember)).expect(404);
    });

    it('solo el administrador retira → 403', async () => {
      await api(app, carlos.token).delete(path(mariaMember)).expect(403);
    });

    it('no retira al último administrador → 409 (FR-006)', async () => {
      await api(app, maria.token).delete(path(mariaMember)).expect(409);
    });

    it('rechaza peticiones sin alcance → 404, 400, 401', async () => {
      await api(app, andrea.token).delete(path(carlosMember)).expect(404);
      await api(app, maria.token).delete(path('abc')).expect(400);
      await api(app).delete(path(carlosMember)).expect(401);
    });
  });
});
