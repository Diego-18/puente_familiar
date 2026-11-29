import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from './prisma.service';

/** Expone `PrismaService` solo si hay base de datos configurada; si no, `null`. */
@Global()
@Module({
  providers: [
    {
      provide: PrismaService,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const url = config.get<string>('DATABASE_URL');
        return url ? new PrismaService(url) : null;
      },
    },
  ],
  exports: [PrismaService],
})
export class DatabaseModule {}
