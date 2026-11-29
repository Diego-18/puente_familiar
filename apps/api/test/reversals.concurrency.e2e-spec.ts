import { randomUUID } from 'node:crypto';
import { LEDGER_STORE, type LedgerStore } from '../src/modules/contributions/ledger.repository';
import { contribute, createFamily, reverse, type Family } from './contributions-helpers';
import { api, createFundsApp, useDatabase } from './funds-helpers';

/** Por HTTP solo en USD: contra una base real no se capturan tasas sintéticas. */
describe(`Concurrencia del libro mayor (e2e, 006, ${useDatabase ? 'PostgreSQL' : 'memoria'})`, () => {
  jest.setTimeout(useDatabase ? 120_000 : 15_000);

  let family: Family;

  beforeEach(async () => {
    family = await createFamily(await createFundsApp());
  });

  afterEach(async () => {
    await family.app.close();
  });

  const balance = async () =>
    (await api(family.app, family.carlos.token).get(`/funds/${family.fundId}/balances`)).body
      .accountingUsdMinor;

  it('dos anulaciones simultáneas del mismo aporte: solo una se registra (R2)', async () => {
    const { body } = await contribute(family, family.carlos).expect(201);
    await contribute(family, family.carlos).expect(201);

    const responses = await Promise.all([
      reverse(family, family.carlos, body.id),
      reverse(family, family.carlos, body.id),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    await expect(balance()).resolves.toBe(30_000);
  });

  it('dos envíos simultáneos con la misma clave: un solo aporte (R1)', async () => {
    const key = randomUUID();

    const responses = await Promise.all([
      contribute(family, family.carlos, undefined, key),
      contribute(family, family.carlos, undefined, key),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([200, 201]);
    expect(responses[0].body).toEqual(responses[1].body);
    await expect(balance()).resolves.toBe(30_000);
  });

  it('el libro devuelve lo guardado: aporte, anulación y orden (FR-005, FR-007)', async () => {
    const first = await contribute(family, family.carlos).expect(201);
    const second = await contribute(family, family.carlos, {
      amountMinor: 5_000,
      currency: 'USD',
      note: 'Extra',
    }).expect(201);
    await reverse(family, family.carlos, first.body.id).expect(201);

    const list = await api(family.app, family.maria.token)
      .get(`/funds/${family.fundId}/contributions`)
      .expect(200);

    expect(list.body.data).toEqual([second.body, { ...first.body, status: 'reversed' }]);
    await expect(balance()).resolves.toBe(5_000);
  });

  it('una línea en otra moneda conserva tasa y fecha; anularla la copia (FR-002)', async () => {
    const store = family.app.get<LedgerStore>(LEDGER_STORE);
    const line = {
      fundId: family.fundId,
      direction: 'CREDIT' as const,
      amountMinor: 107_240_602,
      currency: 'COP' as const,
      usdAmountMinor: 30_000,
      rateApplied: '3574.68673700',
      rateAsOf: '2026-11-28T00:02:31.000Z',
      source: 'SIMULATED' as const,
      referenceType: 'contribution' as const,
      referenceId: randomUUID(),
      actorUserId: family.carlos.id,
      idempotencyKey: randomUUID(),
      note: null,
      createdAt: new Date().toISOString(),
    };
    await store.transaction(family.fundId, ({ ledger }) => ledger.append(line));

    await reverse(family, family.carlos, line.referenceId).expect(201);

    const found = await store.ledger.findContribution(family.fundId, line.referenceId);
    expect(found?.entry).toEqual({ ...line, id: expect.any(String) });
    expect(found?.reversal).toMatchObject({
      direction: 'DEBIT',
      amountMinor: line.amountMinor,
      rateApplied: line.rateApplied,
      rateAsOf: line.rateAsOf,
      idempotencyKey: null,
    });
    const others = await store.ledger.listContributions(family.fundId, {
      page: 1,
      limit: 20,
      contributorId: family.maria.id,
    });
    expect(others.total).toBe(0);
    await expect(balance()).resolves.toBe(0);
  });
});
