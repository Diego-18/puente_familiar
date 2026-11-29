import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { IdentityDocument } from '../../common/documents/document-catalog';
import type { PaginationMetaDto } from '../../common/dto/pagination.dto';
import { DOCUMENT_USAGE_PORT, type DocumentUsagePort } from './document-usage.port';
import { CreateUserDto, QueryUsersDto, ReplaceUserDto, UpdateUserDto } from './dto';
import { documentTaken } from './identity-document';
import {
  DuplicateDocumentError,
  DuplicateEmailError,
  USER_REPOSITORY,
  type UpdateUserData,
  type User,
  type UserRepository,
} from './users.repository';

const EMAIL_TAKEN = 'Ya existe un usuario con ese email';

@Injectable()
export class UsersService {
  constructor(
    @Inject(USER_REPOSITORY) private readonly repository: UserRepository,
    @Inject(DOCUMENT_USAGE_PORT) private readonly usage: DocumentUsagePort,
  ) {}

  /** El documento solo llega desde el registro; el alta por administrador no lo pide. */
  async create(dto: CreateUserDto, document?: IdentityDocument): Promise<User> {
    const email = this.normalizeEmail(dto.email);
    await this.ensureEmailAvailable(email);

    return this.rejectDuplicates(
      this.repository.create({
        email,
        name: dto.name.trim(),
        role: dto.role ?? 'member',
        document,
      }),
    );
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

  findByDocument(document: IdentityDocument): Promise<User | null> {
    return this.repository.findByDocument(document);
  }

  async replace(id: string, dto: ReplaceUserDto): Promise<User> {
    await this.findOne(id);

    const email = this.normalizeEmail(dto.email);
    await this.ensureEmailAvailable(email, id);

    const user = await this.rejectDuplicates(
      this.repository.replace(id, {
        email,
        name: dto.name.trim(),
        role: dto.role,
      }),
    );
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

    const user = await this.rejectDuplicates(this.repository.update(id, changes));
    if (!user) throw new NotFoundException('No existe un usuario con el id indicado');
    return user;
  }

  async remove(id: string): Promise<void> {
    // El historial de los fondos conserva a sus integrantes (004, FR-009).
    if (await this.usage.hasFundRecords(id)) {
      throw new ConflictException('No se puede eliminar una cuenta con registros en fondos');
    }
    const deleted = await this.repository.remove(id);
    if (!deleted) {
      throw new NotFoundException('No existe un usuario con el id indicado');
    }
  }

  private async ensureEmailAvailable(email: string, exceptId?: string): Promise<void> {
    const existing = await this.repository.findByEmail(email);
    if (existing && existing.id !== exceptId) {
      throw new ConflictException(EMAIL_TAKEN);
    }
  }

  // La comprobación previa no cubre dos escrituras simultáneas; la restricción sí.
  private async rejectDuplicates<T>(write: Promise<T>): Promise<T> {
    try {
      return await write;
    } catch (error) {
      if (error instanceof DuplicateEmailError) throw new ConflictException(EMAIL_TAKEN);
      if (error instanceof DuplicateDocumentError) throw documentTaken();
      throw error;
    }
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }
}
