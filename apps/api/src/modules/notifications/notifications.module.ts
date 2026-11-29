import { Module } from '@nestjs/common';
import { repositoryProvider } from '../../common/database/repository.provider';
import { InMemoryNotificationsRepository } from './in-memory-notifications.repository';
import { NotificationsController } from './notifications.controller';
import { NOTIFICATIONS_REPOSITORY, type NotificationsRepository } from './notifications.repository';
import { NotificationsService } from './notifications.service';
import { PrismaNotificationsRepository } from './prisma-notifications.repository';

/** No depende de otros módulos de negocio: `funds` y `withdrawals` lo llaman. */
@Module({
  controllers: [NotificationsController],
  providers: [
    NotificationsService,
    repositoryProvider<NotificationsRepository>(
      NOTIFICATIONS_REPOSITORY,
      InMemoryNotificationsRepository,
      PrismaNotificationsRepository,
    ),
  ],
  exports: [NotificationsService],
})
export class NotificationsModule {}
