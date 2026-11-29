import { Module } from '@nestjs/common';
import { ContributionsModule } from '../contributions/contributions.module';
import { ExchangeRatesModule } from '../exchange-rates/exchange-rates.module';
import { FundsStoreModule } from '../funds/funds-store.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { DisbursementsController } from './disbursements.controller';
import { WithdrawalsController } from './withdrawals.controller';
import { WithdrawalsService } from './withdrawals.service';

/** Las reservas se guardan junto al libro mayor, que exporta `ContributionsModule`. */
@Module({
  imports: [FundsStoreModule, ExchangeRatesModule, ContributionsModule, NotificationsModule],
  controllers: [WithdrawalsController, DisbursementsController],
  providers: [WithdrawalsService],
})
export class WithdrawalsModule {}
