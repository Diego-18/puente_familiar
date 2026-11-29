import { parse } from 'dotenv';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PrismaService } from '../src/common/database/prisma.service';
import type { ExchangeRatesRepository } from '../src/modules/exchange-rates/exchange-rates.repository';
import { CURRENCIES, type ExchangeRate } from '../src/modules/exchange-rates/exchange-rates.types';
import { InMemoryExchangeRatesRepository } from '../src/modules/exchange-rates/in-memory-exchange-rates.repository';
import { PrismaExchangeRatesRepository } from '../src/modules/exchange-rates/prisma-exchange-rates.repository';

/**
 * Por defecto usa memoria (NFR-002). Con `EXCHANGE_RATES_E2E_DATABASE=1` ejecuta
 * el mismo contrato contra la base de `.env`. Las filas de prueba se fechan en
 * el año 2999 y se borran al terminar cada caso, para no dejar tasas falsas.
 */
const useDatabase = process.env.EXCHANGE_RATES_E2E_DATABASE === '1';
const TEST_EPOCH = new Date('2999-01-01T00:00:00.000Z');

const capture = (day: number, rate: string, fetchedHour = 1): ExchangeRate[] =>
  CURRENCIES.map((quote) => ({
    quote,
    rate,
    sourceUpdatedAt: `2999-01-0${day}T00:00:00.000Z`,
    fetchedAt: `2999-01-0${day}T0${fetchedHour}:00:00.000Z`,
  }));

describe(`Repositorio de tasas (005, ${useDatabase ? 'PostgreSQL' : 'memoria'})`, () => {
  jest.setTimeout(useDatabase ? 60_000 : 5_000);

  let prisma: PrismaService | null = null;
  let repository: ExchangeRatesRepository;

  beforeAll(async () => {
    if (!useDatabase) return;
    const { DATABASE_URL } = parse(readFileSync(join(__dirname, '..', '.env')));
    if (!DATABASE_URL) throw new Error('Falta DATABASE_URL en .env');
    prisma = new PrismaService(DATABASE_URL);
    await prisma.$connect();
  });

  beforeEach(() => {
    repository = prisma
      ? new PrismaExchangeRatesRepository(prisma)
      : new InMemoryExchangeRatesRepository();
  });

  afterEach(async () => {
    await prisma?.exchangeRate.deleteMany({ where: { sourceUpdatedAt: { gte: TEST_EPOCH } } });
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  it('devuelve la captura más reciente de cada moneda', async () => {
    await repository.saveCapture(capture(1, '1.50000000'));
    await repository.saveCapture(capture(2, '3574.68673700'));

    await expect(repository.findLatest()).resolves.toEqual(capture(2, '3574.68673700'));
  });

  it('ignora una tasa ya guardada con la misma fecha de origen', async () => {
    await repository.saveCapture(capture(1, '1.50000000'));
    await repository.saveCapture(capture(1, '9.00000000', 2));

    await expect(repository.findLatest()).resolves.toEqual(capture(1, '1.50000000'));
  });
});
