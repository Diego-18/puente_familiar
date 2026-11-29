import { ForbiddenException, UnprocessableEntityException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InMemoryUserRepository, type User } from '../../users/users.repository';
import { UsersService } from '../../users/users.service';
import { AccountService } from '../account.service';
import { AuthService, type AuthenticatedSession } from '../auth.service';
import { InMemoryCredentialRepository } from '../credentials.repository';
import { PasswordHasher } from '../password-hasher';
import { InMemorySessionRepository } from '../sessions.repository';

describe('AccountService (011)', () => {
  const email = 'ana@example.com';
  const current = 'clave-de-prueba-123';
  const next = 'otra-clave-de-prueba';
  let auth: AuthService;
  let service: AccountService;
  let ana: User;

  const open = async (password = current) => {
    const { accessToken } = await auth.login({ email, password });
    return { token: accessToken, session: (await auth.authenticate(accessToken))! };
  };
  const change = (session: AuthenticatedSession, currentPassword = current, userId = ana.id) =>
    service.changePassword(session, userId, { currentPassword, newPassword: next });

  beforeEach(async () => {
    const users = new UsersService(new InMemoryUserRepository(), {
      isInUse: async () => false,
      hasFundRecords: async () => false,
    });
    const credentials = new InMemoryCredentialRepository();
    const sessions = new InMemorySessionRepository();
    const hasher = new PasswordHasher();
    auth = new AuthService(users, credentials, sessions, hasher, new ConfigService({}));
    service = new AccountService(users, credentials, sessions, hasher);
    ana = await auth.register({
      email,
      name: 'Ana López',
      password: current,
      country: 'CO',
      documentType: 'CC',
      documentNumber: '10000001',
    });
  });

  it('FR-001, FR-002: cambia solo el nombre propio', async () => {
    const { session } = await open();

    const updated = await service.updateProfile(session, ana.id, { name: 'Ana María' });

    expect(updated).toMatchObject({ name: 'Ana María', email, role: 'member' });
  });

  it('FR-001, FR-003: no permite tocar otra cuenta', async () => {
    const { session } = await open();

    await expect(service.updateProfile(session, 'otra', { name: 'Intruso' })).rejects.toThrow(
      ForbiddenException,
    );
    await expect(change(session, current, 'otra')).rejects.toThrow(ForbiddenException);
  });

  it('FR-003, FR-005: cambia la contraseña y cierra solo las demás sesiones', async () => {
    const mine = await open();
    const other = await open();

    await change(mine.session);

    expect(await auth.authenticate(mine.token)).not.toBeNull();
    expect(await auth.authenticate(other.token)).toBeNull();
    await expect(auth.login({ email, password: current })).rejects.toThrow();
    await expect(auth.login({ email, password: next })).resolves.toBeDefined();
  });

  it('FR-004: con la actual incorrecta no cambia nada', async () => {
    const mine = await open();
    const other = await open();

    await expect(change(mine.session, 'incorrecta-123')).rejects.toThrow(
      UnprocessableEntityException,
    );

    expect(await auth.authenticate(other.token)).not.toBeNull();
    await expect(auth.login({ email, password: current })).resolves.toBeDefined();
  });
});
