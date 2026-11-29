/** Cliente HTTP del fondo, a través del reenvío del servidor. Sin lógica de negocio. */
import type {
  Balances,
  Conversion,
  Currency,
  Fund,
  FundRole,
  Invitation,
  Member,
  Movement,
  Notification,
  Page,
  Withdrawal,
} from '#shared/types/funds'

interface Options {
  method?: 'POST' | 'PATCH' | 'DELETE'
  body?: object
  query?: Record<string, string | number | undefined>
  headers?: Record<string, string>
}

async function request<T = unknown>(path: string, options: Options = {}): Promise<T> {
  try {
    return (await $fetch(`/api/${path}` as string, options)) as T
  } catch (error) {
    // Sesión vencida: al recargar, la protección de rutas lleva al inicio de sesión.
    if ((error as { statusCode?: number }).statusCode === 401) window.location.assign('/login')
    throw error
  }
}

const idempotent = (key: string) => ({ 'Idempotency-Key': key })
/** Máximo de la API: una familia no lo supera. */
const ALL = { limit: 100 }

export const fundsService = {
  list: () => request<Page<Fund>>('funds', { query: ALL }),
  create: (name: string) => request<Fund>('funds', { method: 'POST', body: { name } }),
  find: (fundId: string) => request<Fund>(`funds/${fundId}`),

  members: (fundId: string) => request<Page<Member>>(`funds/${fundId}/members`, { query: ALL }),
  updateRoles: (fundId: string, memberId: string, roles: FundRole[]) =>
    request(`funds/${fundId}/members/${memberId}`, { method: 'PATCH', body: { roles } }),
  removeMember: (fundId: string, memberId: string) =>
    request(`funds/${fundId}/members/${memberId}`, { method: 'DELETE' }),

  pendingInvitations: (fundId: string) =>
    request<Page<Invitation>>(`funds/${fundId}/invitations`, {
      query: { ...ALL, status: 'pending' },
    }),
  invite: (fundId: string, body: DocumentInput & { roles: FundRole[] }) =>
    request(`funds/${fundId}/invitations`, { method: 'POST', body }),
  myInvitations: () => request<Page<Invitation>>('invitations', { query: ALL }),
  answerInvitation: (invitationId: string, status: 'accepted' | 'rejected' | 'cancelled') =>
    request(`invitations/${invitationId}`, { method: 'PATCH', body: { status } }),

  balances: (fundId: string, referenceCurrency?: Currency) =>
    request<Balances>(`funds/${fundId}/balances`, { query: { referenceCurrency } }),
  contribute: (
    fundId: string,
    body: { amountMinor: number; currency: Currency; note?: string },
    key: string,
  ) =>
    request(`funds/${fundId}/contributions`, { method: 'POST', body, headers: idempotent(key) }),
  convertFromUsd: (to: Currency, amountMinor: number) =>
    request<Conversion>('conversions', { query: { from: 'USD', to, amountMinor } }),

  withdrawals: (fundId: string) =>
    request<Page<Withdrawal>>(`funds/${fundId}/withdrawals`, { query: ALL }),
  requestWithdrawal: (
    fundId: string,
    body: { usdAmountMinor: number; deliveryCurrency: Currency },
    key: string,
  ) => request(`funds/${fundId}/withdrawals`, { method: 'POST', body, headers: idempotent(key) }),
  decide: (
    fundId: string,
    withdrawalId: string,
    body: { status: 'approved' | 'rejected' | 'cancelled'; reason?: string },
  ) => request(`funds/${fundId}/withdrawals/${withdrawalId}`, { method: 'PATCH', body }),
  disburse: (fundId: string, withdrawalId: string, key: string) =>
    request(`funds/${fundId}/withdrawals/${withdrawalId}/disbursements`, {
      method: 'POST',
      body: {},
      headers: idempotent(key),
    }),

  movements: (fundId: string, page: number) =>
    request<Page<Movement>>(`funds/${fundId}/movements`, { query: { page, limit: 20 } }),

  notifications: () => request<Page<Notification>>('notifications', { query: ALL }),
  unreadCount: () => request<{ unread: number }>('notifications/unread-count'),
  markRead: (notificationId: string) =>
    request(`notifications/${notificationId}`, { method: 'PATCH', body: { read: true } }),
}
