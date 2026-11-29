export const MOVEMENT_TYPES = [
  'fund.created',
  'member.roles_changed',
  'member.removed',
  'invitation.created',
  'invitation.accepted',
  'invitation.rejected',
  'invitation.cancelled',
  'contribution.created',
  'contribution.reversed',
  'withdrawal.requested',
  'withdrawal.approved',
  'withdrawal.rejected',
  'withdrawal.cancelled',
  'withdrawal.disbursed',
] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];

/** Montos en forma resumida; nunca lleva documentos ni el detalle de la auditoría. */
export interface MovementSummary {
  usdAmountMinor: number | null;
  currency: string | null;
  simulated: boolean | null;
}

export interface Movement {
  id: string;
  type: MovementType;
  actorId: string;
  occurredAt: string;
  referenceId: string;
  summary: MovementSummary;
}
