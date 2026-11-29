/** Tipos de los contratos `004` a `008` y `010` de la API. */
import type { MaskedDocument } from './auth'

export type Currency = 'USD' | 'EUR' | 'COP' | 'ARS' | 'MXN' | 'BRL'
export type FundRole = 'contributor' | 'administrator' | 'beneficiary'

export interface Page<T> {
  data: T[]
  meta: { page: number; limit: number; total: number; totalPages: number }
}

export interface Fund {
  id: string
  name: string
}

export interface Member {
  id: string
  userId: string
  name: string
  roles: FundRole[]
  permissions: {
    canContribute: boolean
    canRequestWithdrawal: boolean
    canApproveWithdrawal: boolean
    canViewIndividualContributions: boolean
  }
  document: MaskedDocument
}

export interface Invitation {
  id: string
  fundName: string
  document: MaskedDocument
  roles: FundRole[]
}

export interface Attribution {
  text: string
  url: string
}

export interface Balances {
  accountingUsdMinor: number
  reference: {
    currency: Currency
    amountMinor: number
    sourceUpdatedAt: string
    stale: boolean
    attribution: Attribution
  } | null
}

export interface Conversion {
  convertedMinor: number
  sourceUpdatedAt: string
  stale: boolean
  attribution: Attribution
}

export type WithdrawalStatus = 'pending' | 'approved' | 'rejected' | 'cancelled' | 'disbursed'

export interface Withdrawal {
  id: string
  beneficiaryId: string
  usdAmountMinor: number
  deliveryCurrency: Currency
  deliveryAmountMinor: number | null
  status: WithdrawalStatus
  rejectionReason: string | null
  createdAt: string
  estimate: { deliveryAmountMinor: number; attribution: Attribution } | null
}

export type MovementType =
  | 'fund.created'
  | 'member.roles_changed'
  | 'member.removed'
  | 'invitation.created'
  | 'invitation.accepted'
  | 'invitation.rejected'
  | 'invitation.cancelled'
  | 'contribution.created'
  | 'contribution.reversed'
  | 'withdrawal.requested'
  | 'withdrawal.approved'
  | 'withdrawal.rejected'
  | 'withdrawal.cancelled'
  | 'withdrawal.disbursed'

export interface Movement {
  id: string
  type: MovementType
  actorId: string
  occurredAt: string
  summary: { usdAmountMinor: number | null; simulated: boolean | null }
}

export interface Notification {
  id: string
  fundId: string | null
  type: MovementType
  message: string
  createdAt: string
  read: boolean
}
