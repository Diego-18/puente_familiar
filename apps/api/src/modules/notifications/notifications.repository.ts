import type { Page, PageQuery } from '../funds/funds.types';
import type { Notification } from './notifications.types';

export const NOTIFICATIONS_REPOSITORY = Symbol('NOTIFICATIONS_REPOSITORY');

export type NotificationFilter = PageQuery & { unreadOnly: boolean };

export interface NotificationsRepository {
  createMany(data: Omit<Notification, 'id'>[]): Promise<void>;
  /** Los de esa persona, del más reciente al más antiguo. */
  list(recipientUserId: string, filter: NotificationFilter): Promise<Page<Notification>>;
  countUnread(recipientUserId: string): Promise<number>;
  findById(id: string): Promise<Notification | null>;
  /** No cambia la fecha de un aviso ya leído. */
  markRead(id: string, readAt: string): Promise<void>;
}
