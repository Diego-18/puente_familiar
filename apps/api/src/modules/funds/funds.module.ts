import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module';
import { FundsStoreModule } from './funds-store.module';
import { FundsController } from './funds.controller';
import { FundsService } from './funds.service';
import { InvitationsController } from './invitations.controller';
import { MembersController } from './members.controller';

@Module({
  imports: [FundsStoreModule, UsersModule],
  controllers: [FundsController, MembersController, InvitationsController],
  providers: [FundsService],
})
export class FundsModule {}
