import type { PrismaService } from '../../common/database/prisma.service';
import type { Session, SessionRepository } from './sessions.repository';

export class PrismaSessionRepository implements SessionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async save({ tokenHash, userId, expiresAt }: Session): Promise<void> {
    // Evita que las sesiones abandonadas se acumulen en la tabla.
    await this.prisma.session.deleteMany({ where: { expiresAt: { lte: new Date() } } });
    await this.prisma.session.create({
      data: { tokenHash, userId, expiresAt: new Date(expiresAt) },
    });
  }

  async findByTokenHash(tokenHash: string): Promise<Session | null> {
    const row = await this.prisma.session.findUnique({ where: { tokenHash } });
    return row && { ...row, expiresAt: row.expiresAt.toISOString() };
  }

  async remove(tokenHash: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { tokenHash } });
  }

  async removeOthers(userId: string, keepTokenHash: string): Promise<void> {
    await this.prisma.session.deleteMany({
      where: { userId, tokenHash: { not: keepTokenHash } },
    });
  }
}
