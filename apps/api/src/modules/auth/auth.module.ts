import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module';
import { AdminSeeder } from './admin.seeder';
import { AuthService } from './auth.service';
import { CREDENTIAL_REPOSITORY, InMemoryCredentialRepository } from './credentials.repository';
import { PasswordHasher } from './password-hasher';
import { RegistrationsController } from './registrations.controller';
import { InMemorySessionRepository, SESSION_REPOSITORY } from './sessions.repository';
import { SessionsController } from './sessions.controller';

@Module({
  imports: [UsersModule],
  controllers: [RegistrationsController, SessionsController],
  providers: [
    AuthService,
    AdminSeeder,
    PasswordHasher,
    { provide: CREDENTIAL_REPOSITORY, useClass: InMemoryCredentialRepository },
    { provide: SESSION_REPOSITORY, useClass: InMemorySessionRepository },
  ],
  exports: [AuthService],
})
export class AuthModule {}
