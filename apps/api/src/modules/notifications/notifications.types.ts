import type { MovementType } from '../ledger/movements.types';

/** Eventos que generan aviso (FR-006; D8). */
export type NotificationType = Extract<
  MovementType,
  | 'invitation.created'
  | 'member.roles_changed'
  | 'withdrawal.requested'
  | 'withdrawal.approved'
  | 'withdrawal.rejected'
  | 'withdrawal.disbursed'
>;

export interface Notification {
  id: string;
  recipientUserId: string;
  fundId: string | null;
  type: NotificationType;
  message: string;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationRequest {
  type: NotificationType;
  fundId: string;
  /** Quien realizó la acción: no recibe aviso. */
  actorId: string;
  /** Se resuelve dentro de `notify()`, para que un fallo al buscarlos tampoco se propague. */
  recipients: () => Promise<string[]>;
}
