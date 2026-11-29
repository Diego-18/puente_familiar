import { INestApplication, Logger } from '@nestjs/common';
import type { Response } from 'supertest';
import {
  api,
  createAccount,
  createFund,
  createFundsApp,
  memberId,
  type Account,
  useDatabase,
} from './funds-helpers';

describe('Privacidad del documento en fondos (e2e, 004 FR-011, R1)', () => {
  jest.setTimeout(useDatabase ? 120_000 : 15_000);

  let app: INestApplication;
  const logged: string[] = [];

  beforeEach(async () => {
    logged.length = 0;
    for (const level of ['log', 'warn', 'error', 'debug', 'verbose'] as const) {
      jest.spyOn(Logger.prototype, level).mockImplementation((...args: unknown[]) => {
        logged.push(args.map(String).join(' '));
      });
    }
    app = await createFundsApp();
  });

  afterEach(async () => {
    await app.close();
    jest.restoreAllMocks();
  });

  it('el número completo no aparece en respuestas, errores ni logs de las 10 operaciones', async () => {
    const maria: Account = await createAccount(app, 'maria');
    const carlos: Account = await createAccount(app, 'carlos');
    const fundId = await createFund(app, maria);
    const asMaria = api(app, maria.token);
    const asCarlos = api(app, carlos.token);
    const invitations = `/funds/${fundId}/invitations`;
    const body = { ...carlos.document, roles: ['contributor'] };
    const responses: Response[] = [];
    const call = async (request: PromiseLike<Response>, status: number) => {
      const response = await request;
      expect(response.status).toBe(status);
      responses.push(response);
      return response;
    };

    await call(asMaria.post('/funds', { name: 'Otro' }), 201);
    await call(asMaria.get('/funds'), 200);
    await call(asMaria.get(`/funds/${fundId}`), 200);
    const created = await call(asMaria.post(invitations, body), 201);
    await call(asMaria.post(invitations, body), 409);
    await call(asMaria.post(invitations, { ...body, documentType: 'DNI' }), 422);
    await call(asMaria.post(invitations, { ...body, country: carlos.documentNumber }), 422);
    await call(
      asMaria.post(invitations, { ...body, documentNumber: `${carlos.documentNumber}X` }),
      422,
    );
    await call(asMaria.post(invitations, { ...body, roles: [carlos.documentNumber] }), 422);
    await call(asMaria.get(invitations), 200);
    await call(asCarlos.get('/invitations'), 200);
    await call(asCarlos.patch(`/invitations/${created.body.id}`, { status: 'accepted' }), 200);
    await call(asCarlos.patch(`/invitations/${created.body.id}`, { status: 'accepted' }), 409);
    await call(asCarlos.get(`/funds/${fundId}/members`), 200);
    await call(asMaria.post(invitations, body), 409);

    const member = await memberId(app, maria, fundId, carlos);
    const path = `/funds/${fundId}/members/${member}`;
    await call(asMaria.patch(path, { roles: ['beneficiary'] }), 200);
    await call(asCarlos.patch(path, { roles: ['administrator'] }), 403);
    await call(asMaria.delete(path), 204);

    for (const response of responses) {
      for (const { documentNumber } of [maria, carlos]) {
        expect(response.text).not.toContain(documentNumber);
        expect(JSON.stringify(response.headers)).not.toContain(documentNumber);
      }
    }
    // Sin esta comprobación la prueba pasaría aunque no se capturara ningún log.
    expect(logged.join('\n')).toContain(invitations);
    expect(logged.join('\n')).not.toContain(carlos.documentNumber);
    expect(logged.join('\n')).not.toContain(maria.documentNumber);
  });
});
