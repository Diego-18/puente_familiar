import { describe, expect, it } from 'vitest'
import { isProxyAllowed } from '../proxy'

const ID = '11111111-1111-4111-8111-111111111111'

describe('isProxyAllowed (002, D1)', () => {
  it.each([
    ['GET', 'funds'],
    ['POST', 'funds'],
    ['GET', `funds/${ID}/balances`],
    ['POST', `funds/${ID}/contributions`],
    ['POST', `funds/${ID}/withdrawals/${ID}/disbursements`],
    ['DELETE', `funds/${ID}/members/${ID}`],
    ['PATCH', `invitations/${ID}`],
    ['GET', 'notifications/unread-count'],
    ['GET', 'conversions'],
    ['PUT', `users/${ID}/document`],
    ['PUT', `users/${ID}/password`],
    ['PATCH', `users/${ID}/profile`],
  ])('reenvía %s %s', (method, path) => {
    expect(isProxyAllowed(method, path)).toBe(true)
  })

  it.each([
    ['POST', 'sessions'],
    ['GET', 'users'],
    ['DELETE', `users/${ID}`],
    ['GET', `users/${ID}`],
    ['DELETE', `funds/${ID}`],
    ['GET', 'funds/../users'],
    ['GET', 'funds/%2e%2e'],
    ['GET', `funds/${ID}/balances/extra`],
    ['GET', ''],
  ])('rechaza %s %s', (method, path) => {
    expect(isProxyAllowed(method, path)).toBe(false)
  })
})
