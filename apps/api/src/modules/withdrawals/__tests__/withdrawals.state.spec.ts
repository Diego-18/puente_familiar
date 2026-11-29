import { canTransition } from '../withdrawals.state';
import { WITHDRAWAL_STATUSES, type WithdrawalStatus } from '../withdrawals.types';
import { setup } from './fixtures';

const VALID = ['pending>approved', 'pending>rejected', 'pending>cancelled', 'approved>disbursed'];

const PAIRS = WITHDRAWAL_STATUSES.flatMap((from) =>
  WITHDRAWAL_STATUSES.map((to): [WithdrawalStatus, WithdrawalStatus] => [from, to]),
);

describe('Máquina de estados de retiros (007, D4)', () => {
  it.each(PAIRS)('de %s a %s (FR-007)', (from, to) => {
    expect(canTransition(from, to)).toBe(VALID.includes(`${from}>${to}`));
  });

  it.each(['rejected', 'cancelled'] as const)(
    'una solicitud %s no se desembolsa ni se aprueba (FR-009)',
    async (status) => {
      const { request, decide, disburse, balance } = await setup();
      const { id } = await request();
      await decide(id, status);

      await expect(disburse(id)).rejects.toMatchObject({ status: 409 });
      await expect(decide(id, 'approved')).rejects.toMatchObject({ status: 409 });
      await expect(balance()).resolves.toBe(30_000);
    },
  );

  it('solo se desembolsa lo aprobado (FR-006, FR-007)', async () => {
    const { request, disburse, balance } = await setup();
    const { id } = await request();

    await expect(disburse(id)).rejects.toMatchObject({ status: 409 });
    await expect(balance()).resolves.toBe(30_000);
  });

  it('lo aprobado ya no se cancela ni se rechaza (FR-007)', async () => {
    const { request, decide, reserved } = await setup();
    const { id } = await request();
    await decide(id, 'approved');

    await expect(decide(id, 'cancelled')).rejects.toMatchObject({ status: 409 });
    await expect(decide(id, 'rejected')).rejects.toMatchObject({ status: 409 });
    await expect(reserved()).resolves.toBe(10_000);
  });
});
