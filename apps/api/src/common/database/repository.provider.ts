import type { FactoryProvider, Type } from '@nestjs/common';
import { PrismaService } from './prisma.service';

/** Liga un puerto a su adaptador de base de datos, o al de memoria si no la hay. */
export function repositoryProvider<T>(
  token: symbol,
  InMemory: Type<T>,
  Database: new (prisma: PrismaService) => T,
): FactoryProvider<T> {
  return {
    provide: token,
    inject: [PrismaService],
    useFactory: (prisma: PrismaService | null) => (prisma ? new Database(prisma) : new InMemory()),
  };
}
