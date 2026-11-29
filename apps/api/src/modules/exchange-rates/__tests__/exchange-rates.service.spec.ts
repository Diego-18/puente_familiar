import { ServiceUnavailableException, UnprocessableEntityException } from '@nestjs/common';
import { Logger } from '@nestjs/common';
import { ExchangeRatesService } from '../exchange-rates.service';
import { InMemoryExchangeRatesRepository } from '../in-memory-exchange-rates.repository';
import { RateSourceError } from '../open-er-api.client';
import { sourceRates } from './fixtures';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const START = new Date('2026-11-28T12:00:00.000Z');

describe('ExchangeRatesService', () => {
  let repository: InMemoryExchangeRatesRepository;
  let fetchLatest: jest.Mock;
  let service: ExchangeRatesService;

  const advance = (ms: number) => jest.setSystemTime(Date.now() + ms);
  const convert = (amountMinor = 30_000, from = 'USD', to = 'COP') =>
    service.convert({ from, to, amountMinor } as Parameters<ExchangeRatesService['convert']>[0]);

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(START);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    repository = new InMemoryExchangeRatesRepository();
    fetchLatest = jest.fn().mockResolvedValue(sourceRates());
    service = new ExchangeRatesService(repository, { fetchLatest });
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  describe('conversión (FR-001, FR-003, FR-004; D4, D5)', () => {
    it('convierte 300 USD a COP con la tasa y la fecha de origen', async () => {
      await expect(convert()).resolves.toEqual({
        from: 'USD',
        to: 'COP',
        amountMinor: 30_000,
        convertedMinor: 107_240_602,
        rate: '3574.68673700',
        sourceUpdatedAt: '2026-11-28T00:02:31.000Z',
        stale: false,
      });
    });

    it('calcula un cruce desde la base USD', async () => {
      // 100 EUR → BRL = 10000 × 5 / 0.8
      await expect(convert(10_000, 'EUR', 'BRL')).resolves.toMatchObject({
        convertedMinor: 62_500,
        rate: '6.25000000',
      });
    });

    it.each([
      [1, 0],
      [3, 2],
      [5, 2],
      [7, 4],
    ])('redondea el medio centavo hacia el par (%i → %i)', async (amountMinor, expected) => {
      fetchLatest.mockResolvedValue(sourceRates({ BRL: '0.50000000' }));

      await expect(convert(amountMinor, 'USD', 'BRL')).resolves.toMatchObject({
        convertedMinor: expected,
      });
    });

    it('devuelve el mismo monto si las dos monedas coinciden', async () => {
      await expect(convert(1234, 'COP', 'COP')).resolves.toMatchObject({
        convertedMinor: 1234,
        rate: '1.00000000',
      });
    });

    it('rechaza una moneda no admitida', async () => {
      await expect(convert(100, 'USD', 'GBP')).rejects.toThrow(UnprocessableEntityException);
    });

    it('rechaza un resultado que no cabe en un entero exacto', async () => {
      fetchLatest.mockResolvedValue(sourceRates({ COP: '9999999999.00000000' }));

      await expect(convert(999_999_999_999)).rejects.toThrow(UnprocessableEntityException);
    });
  });

  describe('contabilización en USD (006, FR-002)', () => {
    it('entrega el equivalente y la tasa de la moneda de origen, reproducible', async () => {
      await expect(service.toUsd('COP', 107_240_602)).resolves.toEqual({
        usdMinor: 30_000,
        unitsPerUsd: '3574.68673700',
        sourceUpdatedAt: '2026-11-28T00:02:31.000Z',
      });
    });
  });

  describe('refresco diario (FR-001, FR-002; D1)', () => {
    it('captura las seis monedas en la primera consulta (SC-001)', async () => {
      const rates = await service.listRates();

      expect(rates.map((rate) => rate.quote)).toEqual(['USD', 'EUR', 'COP', 'ARS', 'MXN', 'BRL']);
      await expect(repository.findLatest()).resolves.toHaveLength(6);
    });

    it('no vuelve a llamar a la fuente antes de 24 horas', async () => {
      await convert();
      advance(24 * HOUR);
      await convert();

      expect(fetchLatest).toHaveBeenCalledTimes(1);
    });

    it('refresca cuando la captura supera las 24 horas', async () => {
      await convert();
      advance(24 * HOUR + 1);
      fetchLatest.mockResolvedValue(
        sourceRates({ COP: '4000.00000000' }, '2026-11-29T00:02:31.000Z'),
      );

      await expect(convert()).resolves.toMatchObject({ rate: '4000.00000000', stale: false });
      expect(fetchLatest).toHaveBeenCalledTimes(2);
    });

    it('las consultas concurrentes comparten una sola llamada', async () => {
      await Promise.all([convert(), convert(), service.listRates()]);

      expect(fetchLatest).toHaveBeenCalledTimes(1);
    });

    it('si la fuente repite la misma tasa, espera una hora antes de insistir', async () => {
      await convert();
      advance(25 * HOUR);
      await convert();
      advance(59 * MINUTE);
      await convert();
      expect(fetchLatest).toHaveBeenCalledTimes(2);

      advance(MINUTE);
      await convert();
      expect(fetchLatest).toHaveBeenCalledTimes(3);
    });
  });

  describe('fallo de la fuente (FR-005, FR-006; D2, D3)', () => {
    it('conserva la última tasa y registra el fallo', async () => {
      await convert();
      advance(25 * HOUR);
      fetchLatest.mockRejectedValue(new RateSourceError('caída'));

      await expect(convert()).resolves.toMatchObject({ rate: '3574.68673700', stale: false });
      expect(Logger.prototype.error).toHaveBeenCalledTimes(1);
    });

    it('marca la tasa como desactualizada pasadas 48 horas de la captura', async () => {
      await convert();
      fetchLatest.mockRejectedValue(new RateSourceError('caída'));

      advance(48 * HOUR);
      await expect(convert()).resolves.toMatchObject({ stale: false });
      advance(1);
      await expect(convert()).resolves.toMatchObject({ stale: true });
      await expect(service.listRates()).resolves.toEqual(
        expect.arrayContaining([expect.objectContaining({ quote: 'COP', stale: true })]),
      );
    });

    it('sin ninguna tasa responde 503', async () => {
      fetchLatest.mockRejectedValue(new RateSourceError('caída'));

      await expect(convert()).rejects.toThrow(ServiceUnavailableException);
      await expect(service.listRates()).rejects.toThrow(ServiceUnavailableException);
    });

    it.each([
      ['un fallo', new RateSourceError('caída'), 5 * MINUTE],
      ['un 429', new RateSourceError('límite', true), 20 * MINUTE],
    ])('tras %s espera antes de reintentar (NFR-001)', async (_name, error, wait) => {
      fetchLatest.mockRejectedValueOnce(error);

      await expect(convert()).rejects.toThrow(ServiceUnavailableException);
      advance(wait - 1);
      await expect(convert()).rejects.toThrow(ServiceUnavailableException);
      expect(fetchLatest).toHaveBeenCalledTimes(1);

      advance(1);
      await expect(convert()).resolves.toMatchObject({ stale: false });
    });
  });
});
