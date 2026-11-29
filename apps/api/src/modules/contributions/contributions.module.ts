import { Module } from '@nestjs/common';
import { PrismaService } from '../../common/database/prisma.service';
import { ExchangeRatesModule } from '../exchange-rates/exchange-rates.module';
import { FundsStoreModule } from '../funds/funds-store.module';
import { FUND_STORE, type FundStore } from '../funds/funds.repository';
import { BalancesController } from './balances.controller';
import { ContributionsController } from './contributions.controller';
import { ContributionsService } from './contributions.service';
import { InMemoryLedgerStore } from './in-memory-ledger.repository';
import { LEDGER_STORE } from './ledger.repository';
import { PrismaLedgerStore } from './prisma-ledger.repository';
import { ReversalsController } from './reversals.controller';

@Module({
  imports: [FundsStoreModule, ExchangeRatesModule],
  controllers: [ContributionsController, ReversalsController, BalancesController],
  providers: [
    ContributionsService,
    {
      // No usa `repositoryProvider`: el libro en memoria comparte la transacción de fondos.
      provide: LEDGER_STORE,
      inject: [PrismaService, FUND_STORE],
      useFactory: (prisma: PrismaService | null, funds: FundStore) =>
        prisma ? new PrismaLedgerStore(prisma) : new InMemoryLedgerStore(funds),
    },
  ],
  // `007` y `008` reutilizan el libro mayor.
  exports: [LEDGER_STORE],
})
export class ContributionsModule {}
