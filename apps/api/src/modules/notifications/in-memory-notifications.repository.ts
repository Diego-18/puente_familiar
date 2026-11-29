import { randomUUID } from 'node:crypto';
import type { Page } from '../funds/funds.types';
import type { NotificationFilter, NotificationsRepository } from './notifications.repository';
import type { Notification } from './notifications.types';

export class InMemoryNotificationsRepository implements NotificationsRepository {
  private readonly rows = new Map<string, Notification>();

  async createMany(data: Omit<Notification, 'id'>[]): Promise<void> {
    for (const item of data) {
      const id = randomUUID();
      this.rows.set(id, { ...item, id });
    }
  }

  async list(
    recipientUserId: string,
    { page, limit, unreadOnly }: NotificationFilter,
  ): Promise<Page<Notification>> {
    // Invertir antes de ordenar: a igual instante, primero el más nuevo.
    const found = this.of(recipientUserId)
      .reverse()
      .filter((row) => !unreadOnly || !row.readAt)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const items = found.slice((page - 1) * limit, page * limit).map((row) => ({ ...row }));
    return { items, total: found.length };
  }

  async countUnread(recipientUserId: string): Promise<number> {
    return this.of(recipientUserId).filter((row) => !row.readAt).length;
  }

  async findById(id: string): Promise<Notification | null> {
    const row = this.rows.get(id);
    return row ? { ...row } : null;
  }

  async markRead(id: string, readAt: string): Promise<void> {
    const row = this.rows.get(id);
    if (row && !row.readAt) this.rows.set(id, { ...row, readAt });
  }

  private of(recipientUserId: string): Notification[] {
    return [...this.rows.values()].filter((row) => row.recipientUserId === recipientUserId);
  }
}
