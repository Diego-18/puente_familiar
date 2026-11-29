import type { PrismaService } from '../../common/database/prisma.service';
import { Prisma, type User as UserRow } from '../../generated/prisma/client';
import {
  DuplicateEmailError,
  type CreateUserData,
  type FindUsersQuery,
  type PaginatedUsers,
  type ReplaceUserData,
  type UpdateUserData,
  type User,
  type UserRepository,
} from './users.repository';

// Códigos de error de Prisma: https://www.prisma.io/docs/orm/reference/error-reference
const UNIQUE_VIOLATION = 'P2002';
const RECORD_NOT_FOUND = 'P2025';

export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAll({ page, limit, search, role }: FindUsersQuery): Promise<PaginatedUsers> {
    const term = search?.trim();
    const where: Prisma.UserWhereInput = {
      role,
      ...(term && {
        OR: [
          { name: { contains: term, mode: 'insensitive' } },
          { email: { contains: term, mode: 'insensitive' } },
        ],
      }),
    };

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        // Orden determinista: imprescindible para que la paginación sea estable.
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.user.count({ where }),
    ]);

    return { items: rows.map((row) => this.toUser(row)), total };
  }

  async findById(id: string): Promise<User | null> {
    const row = await this.prisma.user.findUnique({ where: { id } });
    return row && this.toUser(row);
  }

  async findByEmail(email: string): Promise<User | null> {
    const row = await this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    return row && this.toUser(row);
  }

  async create(data: CreateUserData): Promise<User> {
    const now = new Date();
    try {
      const row = await this.prisma.user.create({
        data: { ...data, createdAt: now, updatedAt: now },
      });
      return this.toUser(row);
    } catch (error) {
      throw this.hasCode(error, UNIQUE_VIOLATION) ? new DuplicateEmailError() : error;
    }
  }

  replace(id: string, data: ReplaceUserData): Promise<User | null> {
    return this.update(id, data);
  }

  async update(id: string, data: UpdateUserData): Promise<User | null> {
    try {
      const row = await this.prisma.user.update({
        where: { id },
        data: { ...data, updatedAt: new Date() },
      });
      return this.toUser(row);
    } catch (error) {
      if (this.hasCode(error, RECORD_NOT_FOUND)) return null;
      throw this.hasCode(error, UNIQUE_VIOLATION) ? new DuplicateEmailError() : error;
    }
  }

  /** Credenciales y sesiones caen en cascada (ver `schema.prisma`). */
  async remove(id: string): Promise<boolean> {
    const { count } = await this.prisma.user.deleteMany({ where: { id } });
    return count > 0;
  }

  private hasCode(error: unknown, code: string): boolean {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
  }

  private toUser({ createdAt, updatedAt, ...row }: UserRow): User {
    return { ...row, createdAt: createdAt.toISOString(), updatedAt: updatedAt.toISOString() };
  }
}
