/**
 * Lista cerrada de operaciones de la API que el navegador puede pedir (002, D1).
 * `sessions` queda fuera: su respuesta lleva el token.
 */
const ID = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}'

const ALLOWED: Record<string, string[]> = {
  GET: [
    'funds',
    'funds/:id',
    'funds/:id/(members|invitations|balances|withdrawals|movements)',
    'invitations',
    'notifications',
    'notifications/unread-count',
    'conversions',
  ],
  POST: [
    'funds',
    'funds/:id/(invitations|contributions|withdrawals)',
    'funds/:id/withdrawals/:id/disbursements',
  ],
  PATCH: [
    'funds/:id/(members|withdrawals)/:id',
    'invitations/:id',
    'notifications/:id',
    'users/:id/profile',
  ],
  DELETE: ['funds/:id/members/:id'],
  PUT: ['users/:id/(document|password)'],
}

export const isProxyAllowed = (method: string, path: string) =>
  (ALLOWED[method] ?? []).some((route) =>
    new RegExp(`^${route.replaceAll(':id', ID)}$`).test(path),
  )
