import { Module } from '@nestjs/common';
import { repositoryProvider } from '../../common/database/repository.provider';
import { ExchangeRatesController } from './exchange-rates.controller';
import {
  EXCHANGE_RATE_REPOSITORY,
  type ExchangeRatesRepository,
} from './exchange-rates.repository';
import { ExchangeRatesService } from './exchange-rates.service';
import { InMemoryExchangeRatesRepository } from './in-memory-exchange-rates.repository';
import { OpenErApiClient, RATES_SOURCE } from './open-er-api.client';
import { PrismaExchangeRatesRepository } from './prisma-exchange-rates.repository';

@Module({
  controllers: [ExchangeRatesController],
  providers: [
    ExchangeRatesService,
    { provide: RATES_SOURCE, useClass: OpenErApiClient },
    repositoryProvider<ExchangeRatesRepository>(
      EXCHANGE_RATE_REPOSITORY,
      InMemoryExchangeRatesRepository,
      PrismaExchangeRatesRepository,
    ),
  ],
  // `006` y `007` convierten a través del servicio; no leen la tabla.
  exports: [ExchangeRatesService],
})
export class ExchangeRatesModule {}
