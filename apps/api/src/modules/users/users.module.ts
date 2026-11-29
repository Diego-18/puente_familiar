import { Module } from '@nestjs/common';
import { repositoryProvider } from '../../common/database/repository.provider';
import { PrismaUserRepository } from './prisma-users.repository';
import { InMemoryUserRepository, USER_REPOSITORY, type UserRepository } from './users.repository';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  controllers: [UsersController],
  providers: [
    UsersService,
    repositoryProvider<UserRepository>(
      USER_REPOSITORY,
      InMemoryUserRepository,
      PrismaUserRepository,
    ),
  ],
  exports: [UsersService],
})
export class UsersModule {}
