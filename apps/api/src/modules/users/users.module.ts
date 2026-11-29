import { Module } from '@nestjs/common';
import {
  InMemoryUserRepository,
  USER_REPOSITORY,
} from './users.repository';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  controllers: [UsersController],
  providers: [
    UsersService,
    // Punto único de sustitución: cambiar useClass por un adaptador de BD real.
    { provide: USER_REPOSITORY, useClass: InMemoryUserRepository },
  ],
  exports: [UsersService],
})
export class UsersModule {}
