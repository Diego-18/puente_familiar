import { randomUUID } from 'node:crypto';
import { setup } from './fixtures';

const approved = async () => {
  const context = await setup();
  const { id } = await context.request();
  await context.decide(id, 'approved');
  return { ...context, id };
};

describe('Desembolso simulado (007, FR-006, D3)', () => {
  it('descuenta el saldo, libera la reserva y queda marcado como simulado', async () => {
    const { id, disburse, balance, reserved, ledger, fundId } = await approved();
    const key = randomUUID();

    const { withdrawal, replayed } = await disburse(id, undefined, key);

    expect(replayed).toBe(false);
    expect(withdrawal).toMatchObject({
      status: 'disbursed',
      simulated: true,
      disbursedAt: expect.any(String),
    });
    const line = await ledger.ledger.findByIdempotencyKey(fundId, key);
    expect(line?.entry).toMatchObject({
      fundId,
      direction: 'DEBIT',
      referenceType: 'withdrawal',
      referenceId: id,
      source: 'SIMULATED',
      currency: 'COP',
      amountMinor: 35_746_867,
      usdAmountMinor: 10_000,
      rateApplied: '3574.68673700',
    });
    await expect(balance()).resolves.toBe(20_000);
    await expect(reserved()).resolves.toBe(0);
  });

  it('repetir la clave no descuenta dos veces; otra clave da 409 (D6)', async () => {
    const { id, disburse, balance } = await approved();
    const key = randomUUID();

    const first = await disburse(id, undefined, key);
    await expect(disburse(id, undefined, key)).resolves.toEqual({ ...first, replayed: true });
    await expect(disburse(id)).rejects.toMatchObject({ status: 409 });
    await expect(balance()).resolves.toBe(20_000);
  });

  it('una clave ya usada en otro movimiento da 409', async () => {
    const { id, disburse, contribute, carlos, request, decide } = await approved();
    const key = randomUUID();
    const other = await request();
    await decide(other.id, 'approved');
    await disburse(other.id, undefined, key);

    await expect(disburse(id, undefined, key)).rejects.toMatchObject({ status: 409 });
    await expect(contribute(carlos, {}, key)).rejects.toMatchObject({ status: 409 });
  });

  it('dos desembolsos simultáneos: solo uno descuenta (R2)', async () => {
    const { id, disburse, balance } = await approved();

    const results = await Promise.allSettled([disburse(id), disburse(id)]);

    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
    await expect(balance()).resolves.toBe(20_000);
  });

  it('solo quien puede aprobar desembolsa (FR-004)', async () => {
    const { id, disburse, andrea, carlos } = await approved();

    await expect(disburse(id, andrea)).rejects.toMatchObject({ status: 403 });
    await expect(disburse(id, carlos)).rejects.toMatchObject({ status: 404 });
  });

  it('si la auditoría falla, no queda descuento ni cambio de estado', async () => {
    const { id, disburse, funds, balance, reserved } = await approved();
    jest.spyOn(funds.audit, 'append').mockRejectedValueOnce(new Error('sin auditoría'));

    await expect(disburse(id)).rejects.toThrow('sin auditoría');
    await expect(balance()).resolves.toBe(30_000);
    await expect(reserved()).resolves.toBe(10_000);
    await expect(disburse(id)).resolves.toMatchObject({ replayed: false });
  });
});
