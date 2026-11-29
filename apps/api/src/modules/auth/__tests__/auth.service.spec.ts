import {
  ConflictException,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InMemoryUserRepository } from '../../users/users.repository';
import { UsersService } from '../../users/users.service';
import { AuthService } from '../auth.service';
import { InMemoryCredentialRepository } from '../credentials.repository';
import { PasswordHasher } from '../password-hasher';
import { InMemorySessionRepository } from '../sessions.repository';

describe('AuthService', () => {
  const password = 'clave-de-prueba-123';
  const account = {
    email: 'Ana@Example.com',
    name: 'Ana López',
    password,
    country: 'CO' as const,
    documentType: 'CC' as const,
    documentNumber: '10.000.001',
  };
  const stored = { country: 'CO', documentType: 'CC', documentNumber: '10000001' };
  let users: UsersService;
  let credentials: InMemoryCredentialRepository;
  let service: AuthService;

  beforeEach(() => {
    users = new UsersService(new InMemoryUserRepository(), {
      isInUse: async () => false,
      hasFundRecords: async () => false,
    });
    credentials = new InMemoryCredentialRepository();
    service = new AuthService(
      users,
      credentials,
      new InMemorySessionRepository(),
      new PasswordHasher(),
      new ConfigService({ SESSION_TTL_SECONDS: 60 }),
    );
  });

  afterEach(() => jest.useRealTimers());

  it('registra siempre como member y no guarda la contraseña en claro (FR-001, NFR-001)', async () => {
    const user = await service.register(account);
    const stored = await credentials.findByUserId(user.id);

    expect(user.role).toBe('member');
    expect(user).not.toHaveProperty('password');
    expect(stored?.passwordHash).toBeDefined();
    expect(stored?.passwordHash).not.toContain(password);
  });

  it('genera una sal distinta para la misma contraseña (NFR-001)', async () => {
    const first = await service.register(account);
    const second = await service.register({
      ...account,
      email: 'bob@example.com',
      documentNumber: '10000002',
    });

    const hashes = await Promise.all(
      [first, second].map(async (user) => (await credentials.findByUserId(user.id))?.passwordHash),
    );
    expect(hashes[0]).not.toBe(hashes[1]);
  });

  it('rechaza un correo duplicado (FR-002)', async () => {
    await service.register(account);

    await expect(service.register({ ...account, email: 'ana@example.com' })).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('no deja una cuenta sin contraseña si falla su credencial (003 FR-003)', async () => {
    jest.spyOn(credentials, 'save').mockRejectedValueOnce(new Error('sin conexión'));

    await expect(service.register(account)).rejects.toThrow('sin conexión');
    await expect(users.findByEmail(account.email)).resolves.toBeNull();
  });

  it('guarda el documento normalizado junto con la cuenta (009 FR-001, FR-003)', async () => {
    const user = await service.register(account);

    expect(user.document).toEqual(stored);
  });

  it('rechaza un documento repetido con un mensaje genérico (009 FR-004, FR-005)', async () => {
    await service.register(account);
    const repeated = { ...account, email: 'bob@example.com', documentNumber: '10000001' };

    await expect(service.register(repeated)).rejects.toThrow(
      new UnprocessableEntityException('No se pudo completar el registro'),
    );
    await expect(users.findByEmail(repeated.email)).resolves.toBeNull();
  });

  it.each([
    ['un formato inválido', { documentNumber: '12' }],
    ['un tipo ajeno al país', { documentType: 'DNI' as const }],
  ])('rechaza %s sin crear la cuenta (009 FR-002, FR-003)', async (_case, change) => {
    await expect(service.register({ ...account, ...change })).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
    await expect(users.findByEmail(account.email)).resolves.toBeNull();
  });

  it('libera el documento si el alta se revierte (009 FR-010)', async () => {
    jest.spyOn(credentials, 'save').mockRejectedValueOnce(new Error('sin conexión'));
    await expect(service.register(account)).rejects.toThrow('sin conexión');

    await expect(service.register(account)).resolves.toMatchObject({ document: stored });
  });

  it('abre una sesión que autentica al usuario (FR-004, FR-006)', async () => {
    const user = await service.register(account);

    const session = await service.login({ email: 'ANA@example.com', password });
    const authenticated = await service.authenticate(session.accessToken);

    expect(session.accessToken.length).toBeGreaterThanOrEqual(43);
    expect(authenticated?.user.id).toBe(user.id);
    expect(authenticated?.tokenHash).not.toBe(session.accessToken);
  });

  it('responde igual ante correo inexistente, clave errónea o cuenta sin clave (FR-005)', async () => {
    await service.register(account);
    await users.create({ email: 'sinclave@example.com', name: 'Sin clave' });

    const attempts = [
      { email: 'nadie@example.com', password },
      { email: 'ana@example.com', password: 'otra-clave-123' },
      { email: 'ana@example.com', password: `${password} ` },
      { email: 'sinclave@example.com', password },
    ];

    for (const attempt of attempts) {
      await expect(service.login(attempt)).rejects.toThrow(
        new UnauthorizedException('Credenciales no válidas'),
      );
    }
  });

  it('deja de autenticar tras cerrar la sesión (FR-006)', async () => {
    await service.register(account);
    const { accessToken } = await service.login(account);
    const authenticated = await service.authenticate(accessToken);

    await service.logout(authenticated!.tokenHash);

    await expect(service.authenticate(accessToken)).resolves.toBeNull();
  });

  it('descarta una sesión expirada (FR-004)', async () => {
    await service.register(account);
    const { accessToken } = await service.login(account);

    jest.useFakeTimers().setSystemTime(Date.now() + 61_000);

    await expect(service.authenticate(accessToken)).resolves.toBeNull();
  });

  it('descarta la sesión de un usuario eliminado (FR-008)', async () => {
    const user = await service.register(account);
    const { accessToken } = await service.login(account);

    await users.remove(user.id);

    await expect(service.authenticate(accessToken)).resolves.toBeNull();
  });

  it('crea el administrador inicial una sola vez (FR-009)', async () => {
    const admin = { email: 'admin@example.com', name: 'Administrador', password };

    await service.ensureAdmin(admin);
    await service.ensureAdmin(admin);

    const { user } = await service.login(admin);
    expect(user.role).toBe('admin');
  });
});
