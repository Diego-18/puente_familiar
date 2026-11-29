import { OpenErApiClient, RateSourceError } from '../open-er-api.client';

const body = {
  result: 'success',
  base_code: 'USD',
  time_last_update_utc: 'Sat, 28 Nov 2026 00:02:31 +0000',
  rates: {
    USD: 1,
    EUR: 0.8,
    COP: 3574.686737,
    ARS: 1400,
    MXN: 18,
    BRL: 5,
    GBP: 0.7,
  },
};

describe('OpenErApiClient (FR-001, FR-002; R1)', () => {
  const client = new OpenErApiClient();
  const respond = (payload: unknown, status = 200) =>
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify(payload), { status }));
  const withCop = (COP: number) => ({ ...body, rates: { ...body.rates, COP } });

  afterEach(() => jest.restoreAllMocks());

  it('pide la base USD con tiempo límite y solo devuelve las seis monedas', async () => {
    const fetchSpy = respond(body);

    await expect(client.fetchLatest()).resolves.toEqual({
      sourceUpdatedAt: '2026-11-28T00:02:31.000Z',
      rates: {
        USD: '1.00000000',
        EUR: '0.80000000',
        COP: '3574.68673700',
        ARS: '1400.00000000',
        MXN: '18.00000000',
        BRL: '5.00000000',
      },
    });
    expect(fetchSpy).toHaveBeenCalledWith('https://open.er-api.com/v6/latest/USD', {
      signal: expect.any(AbortSignal),
    });
  });

  it.each([
    ['falta una moneda', { ...body, rates: { ...body.rates, BRL: undefined } }],
    ['una tasa no es positiva', withCop(0)],
    ['una tasa se redondea a cero', withCop(1e-12)],
    ['una tasa no cabe en la columna', withCop(1e10)],
    ['la base no es USD', { ...body, base_code: 'EUR' }],
    ['la fuente informa error', { result: 'error', 'error-type': 'unsupported-code' }],
    ['la fecha no es válida', { ...body, time_last_update_utc: 'ayer' }],
  ])('rechaza la respuesta si %s', async (_name, payload) => {
    respond(payload);

    await expect(client.fetchLatest()).rejects.toThrow(RateSourceError);
  });

  it('distingue el límite de peticiones (429)', async () => {
    respond({}, 429);

    await expect(client.fetchLatest()).rejects.toMatchObject({ rateLimited: true });
  });

  it.each([
    ['un estado de error', () => respond({}, 500)],
    ['un fallo de red', () => jest.spyOn(global, 'fetch').mockRejectedValue(new Error('red'))],
    [
      'un cuerpo que no es JSON',
      () => jest.spyOn(global, 'fetch').mockResolvedValue(new Response('<html>')),
    ],
  ])('convierte %s en un error de la fuente', async (_name, arrange) => {
    arrange();

    await expect(client.fetchLatest()).rejects.toMatchObject({
      name: 'RateSourceError',
      rateLimited: false,
    });
  });
});
