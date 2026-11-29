import type { INestApplication } from '@nestjs/common';
import { parse } from 'dotenv';
import { randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join as joinPath } from 'node:path';
import request from 'supertest';
import { PrismaService } from '../src/common/database/prisma.service';
import { bearer, createTestApp, documentAccount } from './helpers';

export interface Account {
  id: string;
  email: string;
  token: string;
  documentNumber: string;
  document: { country: 'CO'; documentType: 'CC'; documentNumber: string };
}

export const UNKNOWN_ID = '11111111-1111-4111-8111-111111111111';

/** Número sintético y único, para poder repetir las pruebas sobre una base real. */
export const randomDocumentNumber = () => `99${randomInt(10_000_000, 99_999_999)}`;

/**
 * Por defecto las pruebas usan memoria (NFR-003 de 009). Con `FUNDS_E2E_DATABASE=1`
 * usan la base de `.env` para comprobar el adaptador Prisma, el bloqueo de fila y
 * el índice parcial. Esa ejecución deja datos sintéticos en la base.
 */
export const useDatabase = process.env.FUNDS_E2E_DATABASE === '1';

export function createFundsApp(): Promise<INestApplication> {
  if (!useDatabase) return createTestApp();
  // Sin administrador inicial: nunca se crea en una base real con la clave de pruebas.
  process.env.ADMIN_EMAIL = '';
  process.env.ADMIN_PASSWORD = '';
  const { DATABASE_URL } = parse(readFileSync(joinPath(__dirname, '..', '.env')));
  if (!DATABASE_URL) throw new Error('Falta DATABASE_URL en .env');
  return createTestApp((builder) =>
    builder.overrideProvider(PrismaService).useValue(new PrismaService(DATABASE_URL)),
  );
}

export const api = (app: INestApplication, token?: string) => {
  const agent = request(app.getHttpServer());
  const headers = token ? bearer(token) : {};
  return {
    get: (path: string) => agent.get(`/api/v1${path}`).set(headers),
    post: (path: string, body: object) => agent.post(`/api/v1${path}`).set(headers).send(body),
    patch: (path: string, body: object) => agent.patch(`/api/v1${path}`).set(headers).send(body),
    put: (path: string, body: object) => agent.put(`/api/v1${path}`).set(headers).send(body),
    delete: (path: string) => agent.delete(`/api/v1${path}`).set(headers),
  };
};

/** Registra una cuenta con documento y abre su sesión. */
export async function createAccount(app: INestApplication, name: string): Promise<Account> {
  const documentNumber = randomDocumentNumber();
  const email = `${name}.${documentNumber}@example.com`;
  const { password } = documentAccount;
  const document = { country: 'CO' as const, documentType: 'CC' as const, documentNumber };

  const created = await api(app)
    .post('/registrations', { email, name, password, ...document })
    .expect(201);
  const session = await api(app).post('/sessions', { email, password }).expect(201);

  return { id: created.body.id, email, token: session.body.accessToken, documentNumber, document };
}

export async function createFund(app: INestApplication, owner: Account): Promise<string> {
  const response = await api(app, owner.token)
    .post('/funds', { name: 'Fondo familiar' })
    .expect(201);
  return response.body.id as string;
}

export const invite = (
  app: INestApplication,
  admin: Account,
  fundId: string,
  invitee: Account,
  roles: string[] = ['contributor'],
) => api(app, admin.token).post(`/funds/${fundId}/invitations`, { ...invitee.document, roles });

/** Invita y acepta; devuelve el id de la membresía. */
export async function join(
  app: INestApplication,
  admin: Account,
  fundId: string,
  invitee: Account,
  roles: string[] = ['contributor'],
): Promise<string> {
  const invitation = await invite(app, admin, fundId, invitee, roles).expect(201);
  await api(app, invitee.token)
    .patch(`/invitations/${invitation.body.id}`, { status: 'accepted' })
    .expect(200);
  return memberId(app, admin, fundId, invitee);
}

export async function memberId(
  app: INestApplication,
  viewer: Account,
  fundId: string,
  target: Account,
): Promise<string> {
  const response = await api(app, viewer.token)
    .get(`/funds/${fundId}/members?limit=100`)
    .expect(200);
  const members = response.body.data as { id: string; userId: string }[];
  return members.find((member) => member.userId === target.id)!.id;
}
