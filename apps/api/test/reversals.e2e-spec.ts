import { contribute, createFamilyWithRates, reverse, type Family } from './contributions-helpers';
import { api, UNKNOWN_ID } from './funds-helpers';

describe('Anulaciones (e2e, 006)', () => {
  let family: Family;
  let contributionId: string;

  beforeEach(async () => {
    family = await createFamilyWithRates(jest.fn());
    contributionId = (await contribute(family, family.carlos).expect(201)).body.id;
  });

  afterEach(async () => {
    await family.app.close();
  });

  it('anula con motivo → 201 y el aporte queda visible como anulado (FR-005)', async () => {
    const { body } = await reverse(family, family.carlos, contributionId).expect(201);

    expect(body).toEqual({
      id: expect.any(String),
      contributionId,
      usdAmountMinor: 30_000,
      reason: 'Monto errado',
      createdAt: expect.any(String),
    });
    const list = await api(family.app, family.carlos.token)
      .get(`/funds/${family.fundId}/contributions`)
      .expect(200);
    expect(list.body.data[0]).toMatchObject({ status: 'reversed', amountMinor: 30_000 });
  });

  it('una segunda anulación → 409', async () => {
    await reverse(family, family.carlos, contributionId).expect(201);

    const response = await reverse(family, family.carlos, contributionId).expect(409);

    expect(response.type).toMatch(/application\/problem\+json/);
  });

  it.each([
    ['sin motivo', {}],
    ['con motivo en blanco', { reason: '     ' }],
    ['con motivo demasiado largo', { reason: 'a'.repeat(281) }],
    ['con campos extra', { reason: 'Monto errado', amountMinor: 1 }],
  ])('rechaza una anulación %s → 422', async (_case, body) => {
    await reverse(family, family.carlos, contributionId, body).expect(422);
  });

  it('el administrador no anula aportes ajenos → 403', async () => {
    await reverse(family, family.maria, contributionId).expect(403);
  });

  it('lo que no puede ver o no existe → 404', async () => {
    await reverse(family, family.andrea, contributionId).expect(404);
    await reverse(family, family.carlos, UNKNOWN_ID).expect(404);
  });

  it('un id malformado → 400', async () => {
    await reverse(family, family.carlos, 'abc').expect(400);
  });

  it('exige sesión → 401', async () => {
    await api(family.app)
      .post(`/funds/${family.fundId}/contributions/${contributionId}/reversals`, {})
      .expect(401);
  });
});
