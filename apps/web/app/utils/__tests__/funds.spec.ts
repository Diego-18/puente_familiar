import { describe, expect, it } from 'vitest'
import type { Member, Withdrawal } from '../../../shared/types/funds'
import { createKeyring, memberName, WITHDRAWAL_LABELS, withdrawalActions } from '../funds'

const member = (userId: string, canApproveWithdrawal: boolean) =>
  ({ userId, name: userId, permissions: { canApproveWithdrawal } }) as Member

const request = (status: Withdrawal['status'], beneficiaryId = 'andrea') =>
  ({ status, beneficiaryId }) as Withdrawal

describe('withdrawalActions (FR-005, FR-013)', () => {
  const maria = member('maria', true)
  const andrea = member('andrea', false)

  it('quien aprueba decide lo pendiente y entrega lo aprobado de otra persona', () => {
    expect(withdrawalActions(request('pending'), maria)).toEqual(['approve', 'reject'])
    expect(withdrawalActions(request('approved'), maria)).toEqual(['disburse'])
  })

  it('quien pidió solo puede cancelar lo pendiente', () => {
    expect(withdrawalActions(request('pending'), andrea)).toEqual(['cancel'])
    expect(withdrawalActions(request('approved'), andrea)).toEqual([])
  })

  it('nadie aprueba ni entrega su propia solicitud', () => {
    expect(withdrawalActions(request('pending', 'maria'), maria)).toEqual(['cancel'])
    expect(withdrawalActions(request('approved', 'maria'), maria)).toEqual([])
  })

  it('otro integrante sin permiso no puede hacer nada', () => {
    expect(withdrawalActions(request('pending'), member('carlos', false))).toEqual([])
  })

  it.each(['rejected', 'cancelled', 'disbursed'] as const)('%s ya no admite acciones', (status) => {
    expect(withdrawalActions(request(status), maria)).toEqual([])
  })

  it('la entrega se rotula como simulada (FR-006)', () => {
    expect(WITHDRAWAL_LABELS.disbursed).toContain('simulad')
  })
})

describe('memberName (FR-012)', () => {
  it('usa el nombre o "Ex integrante"', () => {
    const members = [member('maria', true)]
    expect(memberName(members, 'maria')).toBe('maria')
    expect(memberName(members, 'otro')).toBe('Ex integrante')
  })
})

describe('createKeyring (FR-008)', () => {
  const sequence = () => {
    let n = 0
    return () => `key-${++n}`
  }

  it('repite la clave al reintentar el mismo envío', () => {
    const keyring = createKeyring(sequence())
    expect(keyring.keyFor({ amount: 1 })).toBe(keyring.keyFor({ amount: 1 }))
  })

  it('cambia la clave si cambia el cuerpo o tras un envío correcto', () => {
    const keyring = createKeyring(sequence())
    const first = keyring.keyFor({ amount: 1 })
    const second = keyring.keyFor({ amount: 2 })
    keyring.reset()

    expect(second).not.toBe(first)
    expect(keyring.keyFor({ amount: 2 })).not.toBe(second)
  })
})
