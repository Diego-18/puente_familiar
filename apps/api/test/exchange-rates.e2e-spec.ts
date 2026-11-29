import type { INestApplication } from '@nestjs/common';
import { sourceRates } from '../src/modules/exchange-rates/__tests__/fixtures';
import { RATES_SOURCE, RateSourceError } from '../src/modules/exchange-rates/open-er-api.client';
import { api, createAccount } from './funds-helpers';
import { createTestApp } from './helpers';

const attribution = {
  text: 'Rates By Exchange Rate API',
  url: 'https://www.exchangerate-api.com',
};
const PROBLEM = /application\/problem\+json/;

describe('Tasas de cambio (e2e, 005)', () => {
  let app: INestApplication;
  let token: string;
  const fetchLatest = jest.fn();

  beforeEach(async () => {
    fetchLatest.mockReset().mockResolvedValue(sourceRates());
    app = await createTestApp((builder) =>
      builder.overrideProvider(RATES_SOURCE).useValue({ fetchLatest }),
    );
    token = (await createAccount(app, 'ana')).token;
  });

  afterEach(async () => {
    await app.close();
  });

  describe('GET /exchange-rates', () => {
    it('lista las seis monedas con fecha, estado y atribución (FR-002, FR-007, FR-008)', async () => {
      const { body } = await api(app, token).get('/exchange-rates').expect(200);

      expect(body.attribution).toEqual(attribution);
      expect(body.data.map((rate: { quote: string }) => rate.quote)).toEqual([
        'USD',
        'EUR',
        'COP',
        'ARS',
        'MXN',
        'BRL',
      ]);
      // Solo los campos del contrato: la captura y la respuesta cruda no se exponen.
      expect(body.data[2]).toEqual({
        quote: 'COP',
        rate: '3574.68673700',
        sourceUpdatedAt: '2026-11-28T00:02:31.000Z',
        stale: false,
      });
    });

    it('exige sesión (401) sin consultar la fuente', async () => {
      const response = await api(app).get('/exchange-rates').expect(401);

      expect(response.type).toMatch(PROBLEM);
      expect(fetchLatest).not.toHaveBeenCalled();
    });
  });

  describe('GET /conversions', () => {
    const query = '/conversions?from=USD&to=COP&amountMinor=30000';

    it('convierte 300 USD a COP (FR-001, FR-004, FR-007)', async () => {
      const { body } = await api(app, token).get(query).expect(200);

      expect(body).toEqual({
        from: 'USD',
        to: 'COP',
        amountMinor: 30_000,
        convertedMinor: 107_240_602,
        rate: '3574.68673700',
        sourceUpdatedAt: '2026-11-28T00:02:31.000Z',
        stale: false,
        attribution,
      });
    });

    it('exige sesión (401)', async () => {
      await api(app).get(query).expect(401);
    });

    it.each([
      ['from=GBP&to=COP&amountMinor=100', 'from'],
      ['from=USD&to=cop&amountMinor=100', 'to'],
      ['from=USD&to=COP&amountMinor=0', 'amountMinor'],
      ['from=USD&to=COP&amountMinor=10.5', 'amountMinor'],
      ['from=USD&to=COP&amountMinor=abc', 'amountMinor'],
      ['from=USD&to=COP&amountMinor=1000000000000', 'amountMinor'],
      ['from=USD&to=COP', 'amountMinor'],
      ['from=USD&to=COP&amountMinor=100&extra=1', 'extra'],
    ])('responde 422 con %s (FR-003)', async (params, field) => {
      const response = await api(app, token).get(`/conversions?${params}`).expect(422);

      expect(response.type).toMatch(PROBLEM);
      expect(response.body.errors).toEqual(
        expect.arrayContaining([expect.objectContaining({ field })]),
      );
    });

    it('responde 503 sin detalles internos cuando no hay ninguna tasa (FR-006)', async () => {
      fetchLatest.mockRejectedValue(new RateSourceError('detalle-interno'));

      const response = await api(app, token).get(query).expect(503);

      expect(response.type).toMatch(PROBLEM);
      expect(response.body).toMatchObject({ title: 'Service Unavailable', status: 503 });
      expect(JSON.stringify(response.body)).not.toContain('detalle-interno');
      await api(app, token).get('/exchange-rates').expect(503);
    });
  });
});
