import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DOCUMENT_USAGE_PORT } from '../document-usage.port';
import { CreateUserDto, QueryUsersDto, ReplaceUserDto, UpdateUserDto } from '../dto';
import {
  DuplicateEmailError,
  InMemoryUserRepository,
  USER_REPOSITORY,
  type UserRepository,
} from '../users.repository';
import { UsersService } from '../users.service';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe('UsersService', () => {
  let service: UsersService;
  let repository: UserRepository;

  const usage = { isInUse: jest.fn(), hasFundRecords: jest.fn() };

  beforeEach(async () => {
    usage.hasFundRecords.mockReset().mockResolvedValue(false);
    const moduleRef = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: USER_REPOSITORY, useClass: InMemoryUserRepository },
        { provide: DOCUMENT_USAGE_PORT, useValue: usage },
      ],
    }).compile();

    service = moduleRef.get(UsersService);
    repository = moduleRef.get<UserRepository>(USER_REPOSITORY);
  });

  const validPayload: CreateUserDto = { email: 'Ana@Example.com', name: '  Ana López  ' };

  it('crea un usuario normalizando email/nombre y aplicando el role por defecto (FR-001, FR-010)', async () => {
    const user = await service.create(validPayload);

    expect(user.id).toMatch(UUID_V4);
    expect(user.email).toBe('ana@example.com');
    expect(user.name).toBe('Ana López');
    expect(user.role).toBe('member');
    expect(user.createdAt).toBe(user.updatedAt);
  });

  it('no borra una cuenta con registros en fondos (004, FR-009)', async () => {
    const user = await service.create(validPayload);
    usage.hasFundRecords.mockResolvedValue(true);

    await expect(service.remove(user.id)).rejects.toThrow(ConflictException);
    await expect(service.findOne(user.id)).resolves.toMatchObject({ id: user.id });
  });

  it('rechaza un email duplicado aunque cambie la case (FR-002)', async () => {
    await service.create(validPayload);

    await expect(
      service.create({ email: 'ANA@example.com', name: 'Otra Ana' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect((await repository.findAll({ page: 1, limit: 10 })).total).toBe(1);
  });

  it('responde 409 si la persistencia detecta un duplicado concurrente (003 FR-002)', async () => {
    jest.spyOn(repository, 'create').mockRejectedValue(new DuplicateEmailError());

    await expect(service.create(validPayload)).rejects.toBeInstanceOf(ConflictException);
  });

  it('pagina y filtra por role y texto (FR-003)', async () => {
    await service.create({ email: 'ana@example.com', name: 'Ana López', role: 'member' });
    await service.create({ email: 'bob@example.com', name: 'Bob Ruiz', role: 'admin' });
    await service.create({ email: 'carla@example.com', name: 'Ana Carla', role: 'admin' });

    const pageQuery: QueryUsersDto = Object.assign(new QueryUsersDto(), {
      page: 1,
      limit: 1,
    });
    const page = await service.findAll(pageQuery);
    expect(page.items).toHaveLength(1);
    expect(page.meta).toMatchObject({ page: 1, limit: 1, total: 3, totalPages: 3 });

    const filterQuery: QueryUsersDto = Object.assign(new QueryUsersDto(), {
      role: 'admin',
      search: 'ana',
    });
    const filtered = await service.findAll(filterQuery);
    expect(filtered.items.map((item) => item.email)).toEqual(['carla@example.com']);
  });

  it('lanza 404 al consultar un id inexistente (FR-004)', async () => {
    await expect(service.findOne('9f1c7f3e-5b2a-4c8d-9e1f-2a3b4c5d6e7f')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('reemplaza el recurso completo conservando id y createdAt (FR-005)', async () => {
    const created = await service.create(validPayload);
    const replacement: ReplaceUserDto = {
      email: 'nueva@example.com',
      name: 'Nueva Ana',
      role: 'admin',
    };

    const replaced = await service.replace(created.id, replacement);

    expect(replaced.id).toBe(created.id);
    expect(replaced.createdAt).toBe(created.createdAt);
    expect(replaced).toMatchObject({
      email: 'nueva@example.com',
      name: 'Nueva Ana',
      role: 'admin',
    });
  });

  it('actualiza solo los campos enviados (FR-006)', async () => {
    const created = await service.create(validPayload);
    const patch: UpdateUserDto = Object.assign(new UpdateUserDto(), { name: 'Ana Martín' });

    const updated = await service.update(created.id, patch);

    expect(updated.name).toBe('Ana Martín');
    expect(updated.email).toBe(created.email);
    expect(updated.role).toBe(created.role);
  });

  it('impide que un PATCH reutilice el email de otro usuario (FR-002)', async () => {
    const first = await service.create(validPayload);
    const second = await service.create({ email: 'bob@example.com', name: 'Bob' });
    const patch: UpdateUserDto = Object.assign(new UpdateUserDto(), { email: first.email });

    await expect(service.update(second.id, patch)).rejects.toBeInstanceOf(ConflictException);
  });

  it('elimina el usuario y avisa si ya no existe (FR-007)', async () => {
    const created = await service.create(validPayload);

    await expect(service.remove(created.id)).resolves.toBeUndefined();
    await expect(service.remove(created.id)).rejects.toBeInstanceOf(NotFoundException);
  });
});
