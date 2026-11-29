import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { IdentityDocument } from '../../../common/documents/document-catalog';
import type { DocumentUsagePort } from '../document-usage.port';
import { UserDocumentService } from '../user-document.service';
import { InMemoryUserRepository, type User } from '../users.repository';

describe('UserDocumentService', () => {
  const input = { country: 'CO', documentType: 'CC', documentNumber: '10.000-001' };
  const stored: IdentityDocument = {
    country: 'CO',
    documentType: 'CC',
    documentNumber: '10000001',
  };
  const other = { ...stored, documentNumber: '10000002' };
  let repository: InMemoryUserRepository;
  let usage: jest.Mocked<DocumentUsagePort>;
  let service: UserDocumentService;
  let ana: User;

  beforeEach(async () => {
    repository = new InMemoryUserRepository();
    usage = { isInUse: jest.fn().mockResolvedValue(false), hasFundRecords: jest.fn() };
    service = new UserDocumentService(repository, usage);
    ana = await repository.create({ email: 'ana@example.com', name: 'Ana', role: 'member' });
  });

  const set = (data = input, userId = ana.id) => service.setOwnDocument(ana.id, userId, data);
  const createBob = (document?: typeof stored) =>
    repository.create({ email: 'bob@example.com', name: 'Bob', role: 'member', document });

  it('registra el documento normalizado en una cuenta sin documento (FR-007)', async () => {
    const updated = await set();

    expect(updated.document).toEqual(stored);
    expect(usage.isInUse).not.toHaveBeenCalled();
  });

  it('corrige el documento si no está en uso (FR-007)', async () => {
    await set();

    await expect(set(other)).resolves.toMatchObject({ document: other });
    expect(usage.isInUse).toHaveBeenCalledWith(ana.id, stored);
  });

  it('rechaza la corrección de un documento en uso (FR-007)', async () => {
    await set();
    usage.isInUse.mockResolvedValue(true);

    await expect(set(other)).rejects.toBeInstanceOf(ConflictException);
    await expect(repository.findById(ana.id)).resolves.toMatchObject({ document: stored });
  });

  it('repetir el mismo documento no cambia nada, aunque esté en uso (PUT idempotente)', async () => {
    await set();
    usage.isInUse.mockResolvedValue(true);

    await expect(set()).resolves.toMatchObject({ document: stored });
  });

  it('solo permite modificar el documento propio (FR-007)', async () => {
    const bob = await createBob();

    await expect(set(input, bob.id)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(repository.findById(bob.id)).resolves.toMatchObject({ document: null });
  });

  it('rechaza el documento de otra cuenta con el mensaje genérico (FR-004, FR-005)', async () => {
    await createBob(stored);

    await expect(set()).rejects.toThrow(
      new UnprocessableEntityException('No se pudo completar el registro'),
    );
  });

  it('rechaza un formato inválido (FR-003)', async () => {
    await expect(set({ ...input, documentNumber: '12' })).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
  });

  it('falla si la cuenta ya no existe', async () => {
    await repository.remove(ana.id);

    await expect(set()).rejects.toBeInstanceOf(NotFoundException);
  });
});
