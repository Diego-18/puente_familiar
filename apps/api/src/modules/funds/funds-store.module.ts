import { Module } from '@nestjs/common';
import { repositoryProvider } from '../../common/database/repository.provider';
import { FUND_STORE, type FundStore } from './funds.repository';
import { InMemoryFundStore } from './in-memory-funds.repository';
import { PrismaFundStore } from './prisma-funds.repository';

/** Aparte de `FundsModule`: `users` también consulta los fondos, sin crear un ciclo. */
@Module({
  providers: [repositoryProvider<FundStore>(FUND_STORE, InMemoryFundStore, PrismaFundStore)],
  exports: [FUND_STORE],
})
export class FundsStoreModule {}
