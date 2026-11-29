import type { PrismaService } from '../../common/database/prisma.service';
import type { Prisma } from '../../generated/prisma/client';
import type { Page } from '../funds/funds.types';
import type { NotificationFilter, NotificationsRepository } from './notifications.repository';
import type { Notification, NotificationType } from './notifications.types';

type NotificationRow = Prisma.NotificationGetPayload<object>;

const toNotification = ({ type, readAt, createdAt, ...row }: NotificationRow): Notification => ({
  ...row,
  type: type as NotificationType,
  readAt: readAt?.toISOString() ?? null,
  createdAt: createdAt.toISOString(),
});

export class PrismaNotificationsRepository implements NotificationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createMany(data: Omit<Notification, 'id'>[]): Promise<void> {
    await this.prisma.notification.createMany({
      data: data.map(({ readAt, createdAt, ...item }) => ({
        ...item,
        readAt: readAt && new Date(readAt),
        createdAt: new Date(createdAt),
      })),
    });
  }

  async list(
    recipientUserId: string,
    { page, limit, unreadOnly }: NotificationFilter,
  ): Promise<Page<Notification>> {
    const where = { recipientUserId, readAt: unreadOnly ? null : undefined };
    const [rows, total] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.notification.count({ where }),
    ]);
    return { items: rows.map(toNotification), total };
  }

  countUnread(recipientUserId: string): Promise<number> {
    return this.prisma.notification.count({ where: { recipientUserId, readAt: null } });
  }

  async findById(id: string): Promise<Notification | null> {
    const row = await this.prisma.notification.findUnique({ where: { id } });
    return row && toNotification(row);
  }

  async markRead(id: string, readAt: string): Promise<void> {
    await this.prisma.notification.updateMany({
      where: { id, readAt: null },
      data: { readAt: new Date(readAt) },
    });
  }
}
