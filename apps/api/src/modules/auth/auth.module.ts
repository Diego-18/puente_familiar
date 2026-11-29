import { Module } from '@nestjs/common';
import { repositoryProvider } from '../../common/database/repository.provider';
import { UsersModule } from '../users/users.module';
import { PrismaCredentialRepository } from './prisma-credentials.repository';
import { PrismaSessionRepository } from './prisma-sessions.repository';
import { AccountController } from './account.controller';
import { AccountService } from './account.service';
import { AdminSeeder } from './admin.seeder';
import { AuthService } from './auth.service';
import {
  CREDENTIAL_REPOSITORY,
  InMemoryCredentialRepository,
  type CredentialRepository,
} from './credentials.repository';
import { PasswordHasher } from './password-hasher';
import { RegistrationsController } from './registrations.controller';
import {
  InMemorySessionRepository,
  SESSION_REPOSITORY,
  type SessionRepository,
} from './sessions.repository';
import { SessionsController } from './sessions.controller';

@Module({
  imports: [UsersModule],
  controllers: [RegistrationsController, SessionsController, AccountController],
  providers: [
    AccountService,
    AuthService,
    AdminSeeder,
    PasswordHasher,
    repositoryProvider<CredentialRepository>(
      CREDENTIAL_REPOSITORY,
      InMemoryCredentialRepository,
      PrismaCredentialRepository,
    ),
    repositoryProvider<SessionRepository>(
      SESSION_REPOSITORY,
      InMemorySessionRepository,
      PrismaSessionRepository,
    ),
  ],
  exports: [AuthService],
})
export class AuthModule {}
