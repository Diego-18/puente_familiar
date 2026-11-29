import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { IdentityDocument } from '../../common/documents/document-catalog';

/** Token de inyección: permite sustituir la implementación sin tocar el servicio. */
export const USER_REPOSITORY = Symbol('USER_REPOSITORY');

export const USER_ROLES = ['admin', 'member'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
  /** `null` mientras la cuenta no lo haya registrado (009, FR-006). */
  document: IdentityDocument | null;
}

export interface CreateUserData {
  email: string;
  name: string;
  role: UserRole;
  document?: IdentityDocument;
}

/** El reemplazo administrativo no toca el documento: solo lo cambia su titular. */
export type ReplaceUserData = Omit<CreateUserData, 'document'>;

export interface UpdateUserData {
  email?: string;
  name?: string;
  role?: UserRole;
}

export interface FindUsersQuery {
  page: number;
  limit: number;
  search?: string;
  role?: UserRole;
}

export interface PaginatedUsers {
  items: User[];
  total: number;
}

/** El almacenamiento rechazó un correo repetido (p. ej., dos altas simultáneas). */
export class DuplicateEmailError extends Error {}

/** El almacenamiento rechazó un documento que ya tiene otra cuenta (009, FR-004). */
export class DuplicateDocumentError extends Error {}

export interface UserRepository {
  findAll(query: FindUsersQuery): Promise<PaginatedUsers>;
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  findByDocument(document: IdentityDocument): Promise<User | null>;
  create(data: CreateUserData): Promise<User>;
  replace(id: string, data: ReplaceUserData): Promise<User | null>;
  update(id: string, data: UpdateUserData): Promise<User | null>;
  setDocument(id: string, document: IdentityDocument): Promise<User | null>;
  remove(id: string): Promise<boolean>;
}

/**
 * Implementación de referencia en memoria. No es la única posible: basta con
 * registrar otro proveedor para `USER_REPOSITORY` para usar una BD real.
 */
@Injectable()
export class InMemoryUserRepository implements UserRepository {
  private readonly users = new Map<string, User>();

  async findAll({ page, limit, search, role }: FindUsersQuery): Promise<PaginatedUsers> {
    const term = search?.trim().toLowerCase();

    const matching = [...this.users.values()]
      .filter((user) => !role || user.role === role)
      .filter(
        (user) =>
          !term ||
          user.name.toLowerCase().includes(term) ||
          user.email.toLowerCase().includes(term),
      )
      // Orden determinista: imprescindible para que la paginación sea estable.
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));

    return {
      items: matching.slice((page - 1) * limit, page * limit).map((user) => ({ ...user })),
      total: matching.length,
    };
  }

  async findById(id: string): Promise<User | null> {
    const user = this.users.get(id);
    return user ? { ...user } : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const normalized = email.trim().toLowerCase();
    const user = [...this.users.values()].find((candidate) => candidate.email === normalized);
    return user ? { ...user } : null;
  }

  async findByDocument(document: IdentityDocument): Promise<User | null> {
    const user = this.withDocument(document);
    return user ? { ...user } : null;
  }

  // Comprobar y escribir ocurre sin `await` en medio: dos altas simultáneas no se cruzan.
  async create(data: CreateUserData): Promise<User> {
    if (data.document) this.ensureDocumentFree(data.document);

    const now = new Date().toISOString();
    const user: User = {
      id: randomUUID(),
      email: data.email,
      name: data.name,
      role: data.role,
      createdAt: now,
      updatedAt: now,
      document: data.document ?? null,
    };
    this.users.set(user.id, user);
    return { ...user };
  }

  async setDocument(id: string, document: IdentityDocument): Promise<User | null> {
    const existing = this.users.get(id);
    if (!existing) return null;
    this.ensureDocumentFree(document, id);

    const updated: User = { ...existing, document, updatedAt: new Date().toISOString() };
    this.users.set(id, updated);
    return { ...updated };
  }

  async replace(id: string, data: ReplaceUserData): Promise<User | null> {
    const existing = this.users.get(id);
    if (!existing) return null;

    const updated: User = {
      ...existing,
      email: data.email,
      name: data.name,
      role: data.role,
      updatedAt: new Date().toISOString(),
    };
    this.users.set(id, updated);
    return { ...updated };
  }

  async update(id: string, data: UpdateUserData): Promise<User | null> {
    const existing = this.users.get(id);
    if (!existing) return null;

    const updated: User = {
      ...existing,
      ...data,
      updatedAt: new Date().toISOString(),
    };
    this.users.set(id, updated);
    return { ...updated };
  }

  async remove(id: string): Promise<boolean> {
    return this.users.delete(id);
  }

  private ensureDocumentFree(document: IdentityDocument, exceptId?: string): void {
    const owner = this.withDocument(document);
    if (owner && owner.id !== exceptId) throw new DuplicateDocumentError();
  }

  private withDocument(document: IdentityDocument): User | undefined {
    return [...this.users.values()].find(
      (user) =>
        user.document?.country === document.country &&
        user.document.documentType === document.documentType &&
        user.document.documentNumber === document.documentNumber,
    );
  }
}
