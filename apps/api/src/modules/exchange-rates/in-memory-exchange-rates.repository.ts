import { Injectable } from '@nestjs/common';
import type { ExchangeRatesRepository } from './exchange-rates.repository';
import { CURRENCIES, type ExchangeRate } from './exchange-rates.types';

@Injectable()
export class InMemoryExchangeRatesRepository implements ExchangeRatesRepository {
  private readonly rates = new Map<string, ExchangeRate>();

  async findLatest(): Promise<ExchangeRate[]> {
    const all = [...this.rates.values()];
    return CURRENCIES.flatMap((currency) => {
      const [latest] = all
        .filter((rate) => rate.quote === currency)
        .sort((a, b) => b.fetchedAt.localeCompare(a.fetchedAt));
      return latest ? [{ ...latest }] : [];
    });
  }

  async saveCapture(rates: ExchangeRate[]): Promise<void> {
    for (const rate of rates) {
      const key = `${rate.quote}|${rate.sourceUpdatedAt}`;
      if (!this.rates.has(key)) this.rates.set(key, { ...rate });
    }
  }
}
