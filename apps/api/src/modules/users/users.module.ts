import { Module } from '@nestjs/common';
import { repositoryProvider } from '../../common/database/repository.provider';
import { DOCUMENT_USAGE_PORT, UnusedDocumentUsage } from './document-usage.port';
import { PrismaUserRepository } from './prisma-users.repository';
import { UserDocumentController } from './user-document.controller';
import { UserDocumentService } from './user-document.service';
import { InMemoryUserRepository, USER_REPOSITORY, type UserRepository } from './users.repository';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  controllers: [UsersController, UserDocumentController],
  providers: [
    UsersService,
    UserDocumentService,
    { provide: DOCUMENT_USAGE_PORT, useClass: UnusedDocumentUsage },
    repositoryProvider<UserRepository>(
      USER_REPOSITORY,
      InMemoryUserRepository,
      PrismaUserRepository,
    ),
  ],
  exports: [UsersService],
})
export class UsersModule {}
