import { Module } from '@nestjs/common';
import { PrismaService } from '../../common/database/prisma.service';
import { ContributionsModule } from '../contributions/contributions.module';
import type { InMemoryLedgerStore } from '../contributions/in-memory-ledger.repository';
import { LEDGER_STORE, type LedgerStore } from '../contributions/ledger.repository';
import { FundsStoreModule } from '../funds/funds-store.module';
import { FUND_STORE, type FundStore } from '../funds/funds.repository';
import type { InMemoryFundStore } from '../funds/in-memory-funds.repository';
import { InMemoryMovementsRepository } from './in-memory-movements.repository';
import { MovementsController } from './movements.controller';
import { MOVEMENTS_REPOSITORY } from './movements.repository';
import { MovementsService } from './movements.service';
import { PrismaMovementsRepository } from './prisma-movements.repository';

/** Historial de solo lectura (008): no tiene tabla propia. */
@Module({
  imports: [FundsStoreModule, ContributionsModule],
  controllers: [MovementsController],
  providers: [
    MovementsService,
    {
      // No usa `repositoryProvider`: en memoria lee de los almacenes que ya escriben.
      provide: MOVEMENTS_REPOSITORY,
      inject: [PrismaService, FUND_STORE, LEDGER_STORE],
      useFactory: (prisma: PrismaService | null, funds: FundStore, ledger: LedgerStore) => {
        if (prisma) return new PrismaMovementsRepository(prisma);
        // Sin base de datos, ambos almacenes son los de memoria.
        return new InMemoryMovementsRepository(
          funds as InMemoryFundStore,
          ledger as InMemoryLedgerStore,
        );
      },
    },
  ],
})
export class LedgerModule {}
