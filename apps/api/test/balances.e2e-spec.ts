import { RateSourceError } from '../src/modules/exchange-rates/open-er-api.client';
import { contribute, createFamilyWithRates, type Family } from './contributions-helpers';
import { api, createAccount } from './funds-helpers';

describe('Saldos (e2e, 006)', () => {
  let family: Family;
  const fetchLatest = jest.fn();

  beforeEach(async () => {
    family = await createFamilyWithRates(fetchLatest);
    await contribute(family, family.carlos).expect(201);
  });

  afterEach(async () => {
    await family.app.close();
  });

  const balances = (token?: string, query = '') =>
    api(family.app, token).get(`/funds/${family.fundId}/balances${query}`);

  it('muestra solo el saldo contable si no se pide referencia → 200 (FR-003)', async () => {
    const { body } = await balances(family.andrea.token).expect(200);

    expect(body).toEqual({ accountingUsdMinor: 30_000, reference: null });
  });

  it('separa el de referencia, estimado, con fecha y atribución (FR-004, SC-003)', async () => {
    const { body } = await balances(family.andrea.token, '?referenceCurrency=COP').expect(200);

    expect(body).toEqual({
      accountingUsdMinor: 30_000,
      reference: {
        currency: 'COP',
        amountMinor: 107_240_602,
        rate: '3574.68673700',
        sourceUpdatedAt: '2026-11-28T00:02:31.000Z',
        stale: false,
        estimated: true,
        attribution: {
          text: 'Rates By Exchange Rate API',
          url: 'https://www.exchangerate-api.com',
        },
      },
    });
  });

  it.each(['?referenceCurrency=GBP', '?referenceCurrency=', '?currency=COP'])(
    'rechaza la consulta %s → 422',
    async (query) => {
      await balances(family.andrea.token, query).expect(422);
    },
  );

  it('sin tasa disponible, la referencia → 503 y el contable sigue → 200', async () => {
    fetchLatest.mockRejectedValue(new RateSourceError('caída'));

    await balances(family.andrea.token, '?referenceCurrency=COP').expect(503);
    await balances(family.andrea.token).expect(200);
  });

  it('un fondo ajeno → 404; sin sesión → 401', async () => {
    const stranger = await createAccount(family.app, 'extrano');

    await balances(stranger.token).expect(404);
    await balances().expect(401);
  });
});
