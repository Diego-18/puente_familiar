import { Logger, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { InMemoryNotificationsRepository } from '../in-memory-notifications.repository';
import { NotificationsService } from '../notifications.service';
import type { NotificationRequest } from '../notifications.types';

const PAGE = { page: 1, limit: 20, unreadOnly: false };

describe('NotificationsService', () => {
  const andrea = randomUUID();
  const maria = randomUUID();
  const fundId = randomUUID();
  let repository: InMemoryNotificationsRepository;
  let service: NotificationsService;

  const notify = (overrides: Partial<NotificationRequest> = {}) =>
    service.notify({
      type: 'withdrawal.approved',
      fundId,
      actorId: maria,
      recipients: async () => [andrea],
      ...overrides,
    });
  const inbox = async (userId = andrea) => (await service.list(userId, PAGE)).items;

  beforeEach(() => {
    repository = new InMemoryNotificationsRepository();
    service = new NotificationsService(repository);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  describe('creación (FR-006; D8)', () => {
    it('crea un aviso sin leer con el mensaje de plantilla', async () => {
      await notify();

      expect(await inbox()).toEqual([
        {
          id: expect.any(String),
          fundId,
          type: 'withdrawal.approved',
          message: 'Tu solicitud de retiro fue aprobada',
          createdAt: expect.any(String),
          read: false,
        },
      ]);
    });

    it('no avisa a quien realizó la acción ni repite destinatarios', async () => {
      await notify({ recipients: async () => [maria, andrea, andrea] });

      expect(await inbox(andrea)).toHaveLength(1);
      expect(await inbox(maria)).toHaveLength(0);
    });

    it('NFR-001: un fallo al guardar se registra y no se propaga', async () => {
      const log = jest.spyOn(Logger.prototype, 'error').mockImplementation();
      jest.spyOn(repository, 'createMany').mockRejectedValue(new Error('sin base'));

      await expect(notify()).resolves.toBeUndefined();
      expect(log).toHaveBeenCalled();
    });

    it('NFR-001: un fallo al buscar destinatarios tampoco se propaga', async () => {
      jest.spyOn(Logger.prototype, 'error').mockImplementation();

      await expect(
        notify({ recipients: () => Promise.reject(new Error('sin base')) }),
      ).resolves.toBeUndefined();
    });
  });

  describe('consulta y lectura (FR-007)', () => {
    it('lista solo los propios, del más reciente al más antiguo', async () => {
      jest.useFakeTimers({ now: new Date('2026-11-01T10:00:00.000Z') });
      await notify();
      jest.advanceTimersByTime(60_000);
      await notify({ type: 'withdrawal.disbursed' });
      await notify({ recipients: async () => [randomUUID()] });

      expect((await inbox()).map((item) => item.type)).toEqual([
        'withdrawal.disbursed',
        'withdrawal.approved',
      ]);
    });

    it('marcar como leído baja el contador y filtra con unreadOnly', async () => {
      await notify();
      await notify({ type: 'withdrawal.disbursed' });
      const [first] = await inbox();

      await expect(service.markRead(andrea, first.id)).resolves.toMatchObject({ read: true });

      await expect(service.unreadCount(andrea)).resolves.toBe(1);
      const unread = await service.list(andrea, { ...PAGE, unreadOnly: true });
      expect(unread.meta.total).toBe(1);
      expect(unread.items[0].id).not.toBe(first.id);
    });

    it('marcar dos veces conserva la primera lectura', async () => {
      jest.useFakeTimers({ now: new Date('2026-11-01T10:00:00.000Z') });
      await notify();
      const [{ id }] = await inbox();
      await service.markRead(andrea, id);
      const readAt = (await repository.findById(id))!.readAt;

      jest.advanceTimersByTime(60_000);
      await expect(service.markRead(andrea, id)).resolves.toMatchObject({ read: true });

      expect((await repository.findById(id))!.readAt).toBe(readAt);
    });

    it('el aviso de otra persona se responde como inexistente', async () => {
      await notify();
      const [{ id }] = await inbox();

      await expect(service.markRead(maria, id)).rejects.toBeInstanceOf(NotFoundException);
      await expect(service.markRead(andrea, randomUUID())).rejects.toBeInstanceOf(
        NotFoundException,
      );
      await expect(service.unreadCount(andrea)).resolves.toBe(1);
    });
  });
});
