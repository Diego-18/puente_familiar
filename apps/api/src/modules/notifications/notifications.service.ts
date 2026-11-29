import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { Paged } from '../funds/funds.service';
import {
  NOTIFICATIONS_REPOSITORY,
  type NotificationFilter,
  type NotificationsRepository,
} from './notifications.repository';
import type { Notification, NotificationRequest, NotificationType } from './notifications.types';

const NOTIFICATION_NOT_FOUND = 'No existe un aviso con el id indicado';

/** Plantillas fijas: un aviso nunca incluye documentos, montos ni texto libre (R3). */
const MESSAGES: Record<NotificationType, string> = {
  'invitation.created': 'Tienes una invitación para unirte a un fondo familiar',
  'member.roles_changed': 'Cambiaron tus roles o permisos en un fondo',
  'withdrawal.requested': 'Hay una nueva solicitud de retiro por revisar',
  'withdrawal.approved': 'Tu solicitud de retiro fue aprobada',
  'withdrawal.rejected': 'Tu solicitud de retiro fue rechazada',
  'withdrawal.disbursed': 'Tu retiro fue desembolsado (simulado)',
};

export type NotificationView = Omit<Notification, 'recipientUserId' | 'readAt'> & {
  read: boolean;
};

const toView = ({
  id,
  fundId,
  type,
  message,
  createdAt,
  readAt,
}: Notification): NotificationView => ({
  id,
  fundId,
  type,
  message,
  createdAt,
  read: readAt !== null,
});

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @Inject(NOTIFICATIONS_REPOSITORY) private readonly repository: NotificationsRepository,
  ) {}

  /**
   * Se llama después de confirmar la operación principal. Nunca lanza: un aviso
   * perdido no puede hacer fallar lo que ya quedó registrado (NFR-001; D3).
   */
  async notify({ type, fundId, actorId, recipients }: NotificationRequest): Promise<void> {
    try {
      const targets = new Set(await recipients());
      targets.delete(actorId);
      if (!targets.size) return;

      const createdAt = new Date().toISOString();
      await this.repository.createMany(
        [...targets].map((recipientUserId) => ({
          recipientUserId,
          fundId,
          type,
          message: MESSAGES[type],
          readAt: null,
          createdAt,
        })),
      );
    } catch (error) {
      this.logger.error(
        `No se pudo crear el aviso ${type} del fondo ${fundId}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  async list(userId: string, filter: NotificationFilter): Promise<Paged<NotificationView>> {
    const { items, total } = await this.repository.list(userId, filter);
    const { page, limit } = filter;
    return {
      items: items.map(toView),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  unreadCount(userId: string): Promise<number> {
    return this.repository.countUnread(userId);
  }

  /** El aviso de otra persona se responde como si no existiera (FR-007). */
  async markRead(userId: string, notificationId: string): Promise<NotificationView> {
    const id = notificationId.toLowerCase();
    const found = await this.repository.findById(id);
    if (found?.recipientUserId !== userId) throw new NotFoundException(NOTIFICATION_NOT_FOUND);

    const readAt = found.readAt ?? new Date().toISOString();
    if (!found.readAt) await this.repository.markRead(id, readAt);
    return toView({ ...found, readAt });
  }
}
