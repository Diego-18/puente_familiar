import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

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
}

export interface CreateUserData {
  email: string;
  name: string;
  role: UserRole;
}

export type ReplaceUserData = CreateUserData;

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

export interface UserRepository {
  findAll(query: FindUsersQuery): Promise<PaginatedUsers>;
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  create(data: CreateUserData): Promise<User>;
  replace(id: string, data: ReplaceUserData): Promise<User | null>;
  update(id: string, data: UpdateUserData): Promise<User | null>;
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

  async create(data: CreateUserData): Promise<User> {
    const now = new Date().toISOString();
    const user: User = {
      id: randomUUID(),
      email: data.email,
      name: data.name,
      role: data.role,
      createdAt: now,
      updatedAt: now,
    };
    this.users.set(user.id, user);
    return { ...user };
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
}
