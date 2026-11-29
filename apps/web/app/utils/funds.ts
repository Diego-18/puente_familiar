import type {
  Currency,
  FundRole,
  Member,
  MovementType,
  Withdrawal,
  WithdrawalStatus,
} from '../../shared/types/funds'

export const CURRENCIES: Currency[] = ['USD', 'COP', 'MXN', 'ARS', 'BRL', 'EUR']

export const ROLE_LABELS: Record<FundRole, string> = {
  contributor: 'Aporta',
  administrator: 'Administra',
  beneficiary: 'Recibe dinero',
}

export const WITHDRAWAL_LABELS: Record<WithdrawalStatus, string> = {
  pending: 'Pendiente',
  approved: 'Aprobada, falta entregar',
  rejected: 'Rechazada',
  cancelled: 'Cancelada',
  disbursed: 'Entregada (simulada)',
}

export const MOVEMENT_LABELS: Record<MovementType, string> = {
  'fund.created': 'creó el fondo',
  'member.roles_changed': 'cambió los roles de un integrante',
  'member.removed': 'retiró a un integrante',
  'invitation.created': 'envió una invitación',
  'invitation.accepted': 'aceptó la invitación',
  'invitation.rejected': 'rechazó la invitación',
  'invitation.cancelled': 'canceló una invitación',
  'contribution.created': 'aportó',
  'contribution.reversed': 'anuló un aporte',
  'withdrawal.requested': 'pidió dinero',
  'withdrawal.approved': 'aprobó una solicitud',
  'withdrawal.rejected': 'rechazó una solicitud',
  'withdrawal.cancelled': 'canceló su solicitud',
  'withdrawal.disbursed': 'registró una entrega',
}

export const memberName = (members: Member[], userId: string) =>
  members.find((member) => member.userId === userId)?.name ?? 'Ex integrante'

export type WithdrawalAction = 'approve' | 'reject' | 'disburse' | 'cancel'

/** Refleja las reglas de `007` para mostrar solo lo posible; la API las valida. */
export function withdrawalActions(
  { status, beneficiaryId }: Pick<Withdrawal, 'status' | 'beneficiaryId'>,
  me: Pick<Member, 'userId' | 'permissions'>,
): WithdrawalAction[] {
  const own = beneficiaryId === me.userId
  const decides = me.permissions.canApproveWithdrawal && !own
  if (status === 'pending') {
    if (own) return ['cancel']
    return decides ? ['approve', 'reject'] : []
  }
  return status === 'approved' && decides ? ['disburse'] : []
}

/** Clave de idempotencia por intento: se repite mientras no cambie el cuerpo (002, D5). */
export function createKeyring(generate: () => string = () => crypto.randomUUID()) {
  let last: { body: string; key: string } | null = null
  return {
    keyFor(body: unknown): string {
      const serialized = JSON.stringify(body)
      if (last?.body !== serialized) last = { body: serialized, key: generate() }
      return last.key
    },
    reset() {
      last = null
    },
  }
}
