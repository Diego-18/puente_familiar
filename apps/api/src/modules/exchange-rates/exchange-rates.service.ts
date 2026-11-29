import {
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { convertMinor, effectiveRate } from './conversion';
import {
  EXCHANGE_RATE_REPOSITORY,
  type ExchangeRatesRepository,
} from './exchange-rates.repository';
import { CURRENCIES, type Currency, type ExchangeRate } from './exchange-rates.types';
import { RATES_SOURCE, RateSourceError, type RatesSource } from './open-er-api.client';

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const REFRESH_AFTER_MS = 24 * HOUR_MS;
const STALE_AFTER_MS = 48 * HOUR_MS;
/** El proveedor pide no consultar más de una vez por hora (NFR-001). */
const WAIT_AFTER_SUCCESS_MS = HOUR_MS;
const WAIT_AFTER_FAILURE_MS = 5 * MINUTE_MS;
/** Plazo que el proveedor indica para que se levante un `429`. */
const WAIT_AFTER_RATE_LIMIT_MS = 20 * MINUTE_MS;
const USD_RATE = '1.00000000';

export type RateView = ExchangeRate & { stale: boolean };

export interface ConversionRequest {
  from: Currency;
  to: Currency;
  amountMinor: number;
}

export interface Conversion extends ConversionRequest {
  convertedMinor: number;
  rate: string;
  sourceUpdatedAt: string;
  stale: boolean;
}

export interface UsdValuation {
  usdMinor: number;
  /** Unidades de la moneda de origen por cada USD. */
  unitsPerUsd: string;
  sourceUpdatedAt: string;
}

export interface UsdQuote {
  convertedMinor: number;
  /** Unidades de la moneda de destino por cada USD. */
  rate: string;
  sourceUpdatedAt: string;
  stale: boolean;
}

export type UsdQuoter = (currency: Currency, usdMinor: number) => UsdQuote;

const olderThan = (rate: ExchangeRate, ms: number) => Date.now() - Date.parse(rate.fetchedAt) > ms;

const safeMinor = (minor: bigint): number => {
  if (minor > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new UnprocessableEntityException('El monto convertido está fuera de rango');
  }
  return Number(minor);
};

@Injectable()
export class ExchangeRatesService {
  private readonly logger = new Logger(ExchangeRatesService.name);
  private refreshing: Promise<void> | null = null;
  private nextAttemptAt = 0;

  constructor(
    @Inject(EXCHANGE_RATE_REPOSITORY) private readonly repository: ExchangeRatesRepository,
    @Inject(RATES_SOURCE) private readonly source: RatesSource,
  ) {}

  listRates(): Promise<RateView[]> {
    return this.currentRates(CURRENCIES);
  }

  async convert({ from, to, amountMinor }: ConversionRequest): Promise<Conversion> {
    // El DTO ya lo valida por HTTP; otros módulos llaman al servicio directamente.
    if (!CURRENCIES.includes(from) || !CURRENCIES.includes(to)) {
      throw new UnprocessableEntityException('Moneda no admitida');
    }

    const [source, target] = await this.currentRates([from, to]);

    return {
      from,
      to,
      amountMinor,
      convertedMinor: safeMinor(convertMinor(amountMinor, source.rate, target.rate)),
      rate: effectiveRate(source.rate, target.rate),
      sourceUpdatedAt: [source.sourceUpdatedAt, target.sourceUpdatedAt].sort()[0],
      stale: source.stale || target.stale,
    };
  }

  /**
   * Equivalente en USD para contabilizar (006). Devuelve la tasa de la moneda de
   * origen, no la efectiva: invertida y a 8 decimales no reproduciría el monto.
   */
  async toUsd(currency: Currency, amountMinor: number): Promise<UsdValuation> {
    const [source] = await this.currentRates([currency]);
    return {
      usdMinor: safeMinor(convertMinor(amountMinor, source.rate, USD_RATE)),
      unitsPerUsd: source.rate,
      sourceUpdatedAt: source.sourceUpdatedAt,
    };
  }

  /**
   * Cotizador desde USD para entregar retiros (007), con una sola lectura de las
   * monedas pedidas. USD a USD no depende de que haya tasas.
   */
  async usdQuoter(currencies: readonly Currency[]): Promise<UsdQuoter> {
    const foreign = [...new Set(currencies)].filter((currency) => currency !== 'USD');
    const rates = foreign.length ? await this.currentRates(foreign) : [];

    return (currency, usdMinor) => {
      if (currency === 'USD') {
        const sourceUpdatedAt = new Date().toISOString();
        return { convertedMinor: usdMinor, rate: USD_RATE, sourceUpdatedAt, stale: false };
      }
      // El llamador solo cotiza las monedas que pidió.
      const { rate, sourceUpdatedAt, stale } = rates.find(({ quote }) => quote === currency)!;
      const convertedMinor = safeMinor(convertMinor(usdMinor, USD_RATE, rate));
      return { convertedMinor, rate, sourceUpdatedAt, stale };
    };
  }

  /** Tasas en el orden pedido; `503` si falta alguna: nunca se inventa un valor. */
  private async currentRates(currencies: readonly Currency[]): Promise<RateView[]> {
    let latest = await this.repository.findLatest();
    const outdated =
      latest.length < CURRENCIES.length || latest.some((rate) => olderThan(rate, REFRESH_AFTER_MS));
    if (outdated) {
      await this.refresh();
      latest = await this.repository.findLatest();
    }

    return currencies.map((currency) => {
      const rate = latest.find((candidate) => candidate.quote === currency);
      if (!rate) {
        throw new ServiceUnavailableException('No hay tasa disponible en este momento');
      }
      return { ...rate, stale: olderThan(rate, STALE_AFTER_MS) };
    });
  }

  /** Refresco perezoso (D1): las consultas concurrentes esperan la misma promesa. */
  private refresh(): Promise<void> {
    if (this.refreshing) return this.refreshing;
    if (Date.now() < this.nextAttemptAt) return Promise.resolve();

    this.refreshing = this.capture().finally(() => {
      this.refreshing = null;
    });
    return this.refreshing;
  }

  /** Un fallo no se propaga: se conserva la última tasa válida (FR-006). */
  private async capture(): Promise<void> {
    try {
      const { rates, sourceUpdatedAt } = await this.source.fetchLatest();
      const fetchedAt = new Date().toISOString();
      await this.repository.saveCapture(
        CURRENCIES.map((quote) => ({ quote, rate: rates[quote], sourceUpdatedAt, fetchedAt })),
      );
      this.nextAttemptAt = Date.now() + WAIT_AFTER_SUCCESS_MS;
    } catch (error) {
      const rateLimited = error instanceof RateSourceError && error.rateLimited;
      this.nextAttemptAt =
        Date.now() + (rateLimited ? WAIT_AFTER_RATE_LIMIT_MS : WAIT_AFTER_FAILURE_MS);
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.error(`No se pudieron actualizar las tasas: ${reason}`);
    }
  }
}
