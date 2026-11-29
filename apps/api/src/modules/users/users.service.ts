import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { PaginationMetaDto } from '../../common/dto/pagination.dto';
import { CreateUserDto, QueryUsersDto, ReplaceUserDto, UpdateUserDto } from './dto';
import {
  USER_REPOSITORY,
  type UpdateUserData,
  type User,
  type UserRepository,
} from './users.repository';

@Injectable()
export class UsersService {
  constructor(@Inject(USER_REPOSITORY) private readonly repository: UserRepository) {}

  async create(dto: CreateUserDto): Promise<User> {
    const email = this.normalizeEmail(dto.email);
    await this.ensureEmailAvailable(email);

    return this.repository.create({
      email,
      name: dto.name.trim(),
      role: dto.role ?? 'member',
    });
  }

  async findAll(query: QueryUsersDto): Promise<{ items: User[]; meta: PaginationMetaDto }> {
    const { page, limit, search, role } = query;
    const { items, total } = await this.repository.findAll({ page, limit, search, role });

    return {
      items,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: string): Promise<User> {
    const user = await this.repository.findById(id);
    if (!user) {
      throw new NotFoundException('No existe un usuario con el id indicado');
    }
    return user;
  }

  /** Búsquedas que no fallan si no hay resultado; las usa la autenticación. */
  findById(id: string): Promise<User | null> {
    return this.repository.findById(id);
  }

  findByEmail(email: string): Promise<User | null> {
    return this.repository.findByEmail(this.normalizeEmail(email));
  }

  async replace(id: string, dto: ReplaceUserDto): Promise<User> {
    await this.findOne(id);

    const email = this.normalizeEmail(dto.email);
    await this.ensureEmailAvailable(email, id);

    const user = await this.repository.replace(id, {
      email,
      name: dto.name.trim(),
      role: dto.role,
    });
    // El findOne previo evita el caso normal; esto cubre una carrera concurrente.
    if (!user) throw new NotFoundException('No existe un usuario con el id indicado');
    return user;
  }

  async update(id: string, dto: UpdateUserDto): Promise<User> {
    await this.findOne(id);

    const changes: UpdateUserData = {};
    if (dto.email !== undefined) changes.email = this.normalizeEmail(dto.email);
    if (dto.name !== undefined) changes.name = dto.name.trim();
    if (dto.role !== undefined) changes.role = dto.role;

    if (changes.email) await this.ensureEmailAvailable(changes.email, id);

    const user = await this.repository.update(id, changes);
    if (!user) throw new NotFoundException('No existe un usuario con el id indicado');
    return user;
  }

  async remove(id: string): Promise<void> {
    const deleted = await this.repository.remove(id);
    if (!deleted) {
      throw new NotFoundException('No existe un usuario con el id indicado');
    }
  }

  private async ensureEmailAvailable(email: string, exceptId?: string): Promise<void> {
    const existing = await this.repository.findByEmail(email);
    if (existing && existing.id !== exceptId) {
      throw new ConflictException('Ya existe un usuario con ese email');
    }
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }
}
