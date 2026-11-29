import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { IdentityDocument } from '../../../common/documents/document-catalog';
import { InMemoryNotificationsRepository } from '../../notifications/in-memory-notifications.repository';
import { NotificationsService } from '../../notifications/notifications.service';
import { InMemoryUserRepository, type User } from '../../users/users.repository';
import { UsersService } from '../../users/users.service';
import { FundDocumentUsage } from '../document-usage.adapter';
import { FundsService } from '../funds.service';
import type { FundRole } from '../funds.types';
import { InMemoryFundStore } from '../in-memory-funds.repository';

/** Documentos sintéticos. */
const doc = (documentNumber: string): IdentityDocument => ({
  country: 'CO',
  documentType: 'CC',
  documentNumber,
});

const PAGE = { page: 1, limit: 20 };
const DAY = 24 * 60 * 60 * 1000;

describe('FundsService', () => {
  let store: InMemoryFundStore;
  let users: InMemoryUserRepository;
  let service: FundsService;
  let usage: FundDocumentUsage;
  let maria: User;
  let carlos: User;
  let andrea: User;

  const account = (name: string, document?: IdentityDocument) =>
    users.create({ email: `${name}@example.com`, name, role: 'member', document });
  const createFund = () => service.createFund(maria, 'Fondo familiar');
  const invite = (fundId: string, user: User, roles: FundRole[] = ['contributor']) =>
    service.createInvitation(maria.id, fundId, { ...user.document!, roles });
  const memberOf = async (fundId: string, user: User) =>
    (await store.members.findByUser(fundId, user.id))!;
  /** Invita y acepta, como lo haría la persona invitada. */
  const join = async (fundId: string, user: User, roles: FundRole[] = ['contributor']) => {
    const invitation = await invite(fundId, user, roles);
    await service.respondInvitation(user, invitation.id, 'accepted');
    return memberOf(fundId, user);
  };

  beforeEach(async () => {
    store = new InMemoryFundStore();
    users = new InMemoryUserRepository();
    usage = new FundDocumentUsage(store);
    service = new FundsService(
      store,
      new UsersService(users, usage),
      new NotificationsService(new InMemoryNotificationsRepository()),
    );
    maria = await account('maria', doc('10000001'));
    carlos = await account('carlos', doc('10000002'));
    andrea = await account('andrea', doc('10000003'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('crear y consultar fondos', () => {
    it('FR-001: crea un fondo con nombre recortado y moneda base USD', async () => {
      const fund = await service.createFund(maria, '  Fondo familiar  ');

      expect(fund).toMatchObject({
        name: 'Fondo familiar',
        baseCurrency: 'USD',
        createdBy: maria.id,
      });
    });

    it('FR-002: quien lo crea queda como administradora', async () => {
      const fund = await createFund();

      expect(await memberOf(fund.id, maria)).toMatchObject({
        status: 'active',
        roles: ['administrator'],
        permissions: {
          canContribute: false,
          canRequestWithdrawal: false,
          canApproveWithdrawal: true,
          canViewIndividualContributions: true,
        },
      });
    });

    it('FR-010: una cuenta sin documento no puede crear un fondo', async () => {
      const sinDocumento = await account('sin');

      await expect(service.createFund(sinDocumento, 'Fondo')).rejects.toThrow(
        UnprocessableEntityException,
      );
      expect((await service.listFunds(sinDocumento.id, PAGE)).meta.total).toBe(0);
    });

    it('FR-008: lista y muestra solo los fondos propios; lo ajeno es 404', async () => {
      const fund = await createFund();

      expect((await service.listFunds(maria.id, PAGE)).items).toEqual([fund]);
      expect((await service.listFunds(carlos.id, PAGE)).items).toEqual([]);
      await expect(service.getFund(carlos.id, fund.id)).rejects.toThrow(NotFoundException);
      await expect(service.listMembers(carlos.id, fund.id, PAGE)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('FR-007: cualquier integrante ve la lista de integrantes con sus roles', async () => {
      const fund = await createFund();
      await join(fund.id, carlos);

      const { items, meta } = await service.listMembers(carlos.id, fund.id, PAGE);

      expect(meta).toEqual({ page: 1, limit: 20, total: 2, totalPages: 1 });
      expect(items.map(({ member, document }) => [member.roles, document])).toEqual(
        expect.arrayContaining([
          [['administrator'], maria.document],
          [['contributor'], carlos.document],
        ]),
      );
    });

    it('010 FR-001: cada integrante trae el nombre de su cuenta', async () => {
      const fund = await createFund();
      const member = await join(fund.id, carlos);

      const { items } = await service.listMembers(maria.id, fund.id, PAGE);
      const updated = await service.updateMember(maria.id, fund.id, member.id, {
        roles: ['beneficiary'],
      });

      expect(items.map(({ name }) => name).sort()).toEqual(['carlos', 'maria']);
      expect(updated.name).toBe('carlos');
    });

    it('010 FR-002: cada invitación trae el nombre del fondo', async () => {
      const fund = await createFund();
      const created = await invite(fund.id, carlos);

      const mine = await service.listMyInvitations(carlos, PAGE);
      const byFund = await service.listFundInvitations(maria.id, fund.id, PAGE);
      const answered = await service.respondInvitation(carlos, created.id, 'accepted');

      for (const invitation of [created, mine.items[0], byFund.items[0], answered]) {
        expect(invitation.fundName).toBe('Fondo familiar');
      }
    });
  });

  describe('invitaciones', () => {
    it('FR-003: invita por documento normalizado, con vencimiento a 30 días', async () => {
      const fund = await createFund();

      const invitation = await service.createInvitation(maria.id, fund.id, {
        country: 'CO',
        documentType: 'CC',
        documentNumber: '10.000.002',
        roles: ['contributor', 'beneficiary'],
      });

      expect(invitation).toMatchObject({ status: 'pending', document: carlos.document });
      expect(Date.parse(invitation.expiresAt) - Date.parse(invitation.createdAt)).toBe(30 * DAY);
    });

    it('FR-003: rechaza documento inválido, integrante activo e invitación duplicada', async () => {
      const fund = await createFund();
      await join(fund.id, carlos);
      await invite(fund.id, andrea);

      await expect(
        service.createInvitation(maria.id, fund.id, { ...doc('1'), roles: ['contributor'] }),
      ).rejects.toThrow(UnprocessableEntityException);
      await expect(invite(fund.id, carlos)).rejects.toThrow(ConflictException);
      await expect(invite(fund.id, andrea)).rejects.toThrow(ConflictException);
    });

    it('FR-003: solo el administrador invita y lista invitaciones', async () => {
      const fund = await createFund();
      await join(fund.id, carlos);
      const body = { ...andrea.document!, roles: ['contributor' as const] };

      await expect(service.createInvitation(carlos.id, fund.id, body)).rejects.toThrow(
        ForbiddenException,
      );
      await expect(service.createInvitation(andrea.id, fund.id, body)).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.listFundInvitations(carlos.id, fund.id, PAGE)).rejects.toThrow(
        ForbiddenException,
      );
      expect((await service.listFundInvitations(maria.id, fund.id, PAGE)).meta.total).toBe(1);
    });

    it('FR-004: una cédula sin cuenta queda pendiente hasta que se registre y acepte', async () => {
      const fund = await createFund();
      const invitation = await service.createInvitation(maria.id, fund.id, {
        ...doc('10000009'),
        roles: ['beneficiary'],
      });
      const nuevo = await account('nuevo', doc('10000009'));

      expect((await service.listMyInvitations(nuevo, PAGE)).items).toEqual([invitation]);
      await service.respondInvitation(nuevo, invitation.id, 'accepted');

      expect(await memberOf(fund.id, nuevo)).toMatchObject({
        status: 'active',
        roles: ['beneficiary'],
        permissions: { canRequestWithdrawal: true, canContribute: false },
      });
    });

    it('FR-004: rechazar cierra la invitación sin crear membresía', async () => {
      const fund = await createFund();
      const invitation = await invite(fund.id, carlos);

      const rejected = await service.respondInvitation(carlos, invitation.id, 'rejected');

      expect(rejected.status).toBe('rejected');
      expect(rejected.respondedAt).not.toBeNull();
      expect(await store.members.findByUser(fund.id, carlos.id)).toBeNull();
      await expect(service.respondInvitation(carlos, invitation.id, 'accepted')).rejects.toThrow(
        ConflictException,
      );
    });

    it('FR-004: solo el documento invitado responde y solo el administrador cancela', async () => {
      const fund = await createFund();
      await join(fund.id, andrea);
      const invitation = await invite(fund.id, carlos);
      const ajeno = await account('ajeno', doc('10000008'));
      const respond = (user: User, status: 'accepted' | 'rejected' | 'cancelled') =>
        service.respondInvitation(user, invitation.id, status);

      await expect(respond(maria, 'accepted')).rejects.toThrow(ForbiddenException);
      await expect(respond(andrea, 'cancelled')).rejects.toThrow(ForbiddenException);
      await expect(respond(carlos, 'cancelled')).rejects.toThrow(ForbiddenException);
      await expect(respond(ajeno, 'accepted')).rejects.toThrow(NotFoundException);
      await expect(respond(ajeno, 'cancelled')).rejects.toThrow(NotFoundException);
      await expect(respond(maria, 'cancelled')).resolves.toMatchObject({ status: 'cancelled' });
    });

    it('FR-004: una cuenta sin documento recibe 403 exista o no la invitación', async () => {
      const sinDocumento = await account('sin');

      await expect(
        service.respondInvitation(sinDocumento, 'no-existe', 'accepted'),
      ).rejects.toThrow(ForbiddenException);
      expect((await service.listMyInvitations(sinDocumento, PAGE)).items).toEqual([]);
    });

    it('FR-004: una invitación vencida no se acepta y permite reinvitar', async () => {
      const fund = await createFund();
      const invitation = await invite(fund.id, carlos);
      jest.useFakeTimers().setSystemTime(Date.now() + 31 * DAY);

      await expect(service.respondInvitation(carlos, invitation.id, 'accepted')).rejects.toThrow(
        ConflictException,
      );
      expect((await store.invitations.findById(invitation.id))!.status).toBe('expired');
      await expect(invite(fund.id, carlos)).resolves.toMatchObject({ status: 'pending' });
      expect((await service.listMyInvitations(carlos, PAGE)).meta.total).toBe(1);
    });
  });

  describe('roles, permisos y retiro', () => {
    it('FR-005: asigna varios roles y aplica sus permisos por defecto', async () => {
      const fund = await createFund();
      const member = await join(fund.id, carlos);

      const { member: updated } = await service.updateMember(maria.id, fund.id, member.id, {
        roles: ['contributor', 'beneficiary'],
      });

      expect(updated.permissions).toMatchObject({
        canContribute: true,
        canRequestWithdrawal: true,
        canApproveWithdrawal: false,
      });
    });

    it('FR-006: el administrador ajusta permisos y quitar un rol retira los suyos', async () => {
      const fund = await createFund();
      const member = await join(fund.id, carlos, ['contributor', 'administrator']);
      const change = (input: Parameters<FundsService['updateMember']>[3]) =>
        service.updateMember(maria.id, fund.id, member.id, input);

      await change({ permissions: { canRequestWithdrawal: true } });
      const { member: updated } = await change({ roles: ['contributor'] });

      expect(updated.permissions).toEqual({
        canContribute: true,
        canRequestWithdrawal: true,
        canApproveWithdrawal: false,
        canViewIndividualContributions: false,
      });
    });

    it('FR-006: aprobar retiros exige el rol administrador', async () => {
      const fund = await createFund();
      const member = await join(fund.id, carlos);

      await expect(
        service.updateMember(maria.id, fund.id, member.id, {
          permissions: { canApproveWithdrawal: true },
        }),
      ).rejects.toThrow(UnprocessableEntityException);
    });

    it('FR-006: solo el administrador cambia o retira integrantes', async () => {
      const fund = await createFund();
      const member = await join(fund.id, carlos);

      await expect(
        service.updateMember(carlos.id, fund.id, member.id, { roles: ['administrator'] }),
      ).rejects.toThrow(ForbiddenException);
      await expect(service.removeMember(carlos.id, fund.id, member.id)).rejects.toThrow(
        ForbiddenException,
      );
      await expect(service.removeMember(andrea.id, fund.id, member.id)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('FR-006: un integrante de otro fondo no existe en este', async () => {
      const fund = await createFund();
      const other = await service.createFund(carlos, 'Otro');
      const foreign = await memberOf(other.id, carlos);

      await expect(service.removeMember(maria.id, fund.id, foreign.id)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('FR-006: nunca deja el fondo sin administrador', async () => {
      const fund = await createFund();
      const own = await memberOf(fund.id, maria);

      await expect(
        service.updateMember(maria.id, fund.id, own.id, { roles: ['contributor'] }),
      ).rejects.toThrow(ConflictException);
      await expect(service.removeMember(maria.id, fund.id, own.id)).rejects.toThrow(
        ConflictException,
      );
    });

    it('FR-006: con otro administrador asignado, puede retirarse a sí mismo', async () => {
      const fund = await createFund();
      await join(fund.id, carlos, ['administrator']);
      const own = await memberOf(fund.id, maria);

      await service.removeMember(maria.id, fund.id, own.id);

      expect(await store.members.countActiveAdministrators(fund.id)).toBe(1);
    });

    it('FR-009: retira al integrante, conserva la fila y la reactiva al reinvitar', async () => {
      const fund = await createFund();
      const member = await join(fund.id, carlos);

      await service.removeMember(maria.id, fund.id, member.id);

      expect(await memberOf(fund.id, carlos)).toMatchObject({ id: member.id, status: 'removed' });
      await expect(service.getFund(carlos.id, fund.id)).rejects.toThrow(NotFoundException);
      await expect(service.removeMember(maria.id, fund.id, member.id)).rejects.toThrow(
        NotFoundException,
      );

      const back = await join(fund.id, carlos, ['beneficiary']);
      expect(back).toMatchObject({ id: member.id, status: 'active', removedAt: null });
      expect(back.roles).toEqual(['beneficiary']);
    });
  });

  describe('auditoría y documento en uso', () => {
    it('NFR-002: cada cambio deja exactamente un evento, sin documentos completos', async () => {
      const fund = await createFund();
      const member = await join(fund.id, carlos);
      await service.updateMember(maria.id, fund.id, member.id, { roles: ['beneficiary'] });
      await service.removeMember(maria.id, fund.id, member.id);
      const pending = await invite(fund.id, andrea);
      await service.respondInvitation(maria, pending.id, 'cancelled');

      expect(store.auditLog.map((event) => event.action)).toEqual([
        'fund.created',
        'invitation.created',
        'invitation.accepted',
        'member.updated',
        'member.removed',
        'invitation.created',
        'invitation.cancelled',
      ]);
      const serialized = JSON.stringify(store.auditLog);
      expect(serialized).not.toContain(carlos.document!.documentNumber);
      expect(serialized).not.toContain(andrea.document!.documentNumber);
    });

    it('NFR-002: un cambio rechazado no deja evento', async () => {
      const fund = await createFund();
      const own = await memberOf(fund.id, maria);

      await expect(service.removeMember(maria.id, fund.id, own.id)).rejects.toThrow();

      expect(store.auditLog).toHaveLength(1);
    });

    it('009 FR-007: está en uso con membresía activa o invitación pendiente', async () => {
      const inUse = (user: User) => usage.isInUse(user.id, user.document!);
      expect(await inUse(carlos)).toBe(false);

      const fund = await createFund();
      const invitation = await invite(fund.id, carlos);
      expect(await inUse(carlos)).toBe(true);

      await service.respondInvitation(carlos, invitation.id, 'rejected');
      expect(await inUse(carlos)).toBe(false);

      const member = await join(fund.id, carlos);
      expect(await inUse(carlos)).toBe(true);

      await service.removeMember(maria.id, fund.id, member.id);
      expect(await inUse(carlos)).toBe(false);
    });

    it('una cuenta con registros en fondos no se puede borrar', async () => {
      await createFund();

      expect(await usage.hasFundRecords(maria.id)).toBe(true);
      expect(await usage.hasFundRecords(carlos.id)).toBe(false);
    });
  });
});
