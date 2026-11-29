import type { PrismaService } from '../../common/database/prisma.service';
import type { Credential, CredentialRepository } from './credentials.repository';

export class PrismaCredentialRepository implements CredentialRepository {
  constructor(private readonly prisma: PrismaService) {}

  async save({ userId, passwordHash }: Credential): Promise<void> {
    await this.prisma.credential.upsert({
      where: { userId },
      create: { userId, passwordHash },
      update: { passwordHash },
    });
  }

  findByUserId(userId: string): Promise<Credential | null> {
    return this.prisma.credential.findUnique({ where: { userId } });
  }
}
