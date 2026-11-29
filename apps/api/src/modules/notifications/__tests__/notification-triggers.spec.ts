import { Logger } from '@nestjs/common';
import type { IdentityDocument } from '../../../common/documents/document-catalog';
import { FundDocumentUsage } from '../../funds/document-usage.adapter';
import { FundsService } from '../../funds/funds.service';
import { InMemoryFundStore } from '../../funds/in-memory-funds.repository';
import { InMemoryUserRepository } from '../../users/users.repository';
import { UsersService } from '../../users/users.service';
import { setup as setupWithdrawals } from '../../withdrawals/__tests__/fixtures';
import { InMemoryNotificationsRepository } from '../in-memory-notifications.repository';
import { NotificationsService } from '../notifications.service';

const PAGE = { page: 1, limit: 20, unreadOnly: false };

const typesFor = async (service: NotificationsService, userId: string) =>
  (await service.list(userId, PAGE)).items.map((item) => item.type);

const failNotifications = (repository: InMemoryNotificationsRepository) => {
  jest.spyOn(Logger.prototype, 'error').mockImplementation();
  jest.spyOn(repository, 'createMany').mockRejectedValue(new Error('sin base'));
};

afterEach(() => {
  jest.restoreAllMocks();
});

describe('avisos de retiros (FR-006; D8)', () => {
  let ctx: Awaited<ReturnType<typeof setupWithdrawals>>;
  const types = (userId: string) => typesFor(ctx.notifications, userId);

  beforeEach(async () => {
    ctx = await setupWithdrawals();
  });

  it('una solicitud nueva avisa solo a los administradores', async () => {
    const otherAdmin = await ctx.addMember(['administrator']);

    await ctx.request();

    expect(await types(ctx.maria)).toEqual(['withdrawal.requested']);
    expect(await types(otherAdmin)).toEqual(['withdrawal.requested']);
    expect(await types(ctx.andrea)).toEqual([]);
    expect(await types(ctx.carlos)).toEqual([]);
  });

  it('repetir la clave no repite el aviso', async () => {
    const key = '22222222-2222-4222-8222-222222222222';
    await ctx.request(ctx.andrea, {}, key);
    await ctx.request(ctx.andrea, {}, key);

    expect(await types(ctx.maria)).toHaveLength(1);
  });

  it('aprobación y desembolso avisan a la beneficiaria, sin repetir al reintentar', async () => {
    const { id } = await ctx.request();
    await ctx.decide(id, 'approved');
    const key = '33333333-3333-4333-8333-333333333333';
    await ctx.disburse(id, ctx.maria, key);
    await ctx.disburse(id, ctx.maria, key);

    const received = await types(ctx.andrea);
    expect(received).toHaveLength(2);
    expect(received).toEqual(
      expect.arrayContaining(['withdrawal.approved', 'withdrawal.disbursed']),
    );
  });

  it('el rechazo avisa a la beneficiaria', async () => {
    const { id } = await ctx.request();
    await ctx.decide(id, 'rejected');

    expect(await types(ctx.andrea)).toEqual(['withdrawal.rejected']);
  });

  it('cancelar la propia solicitud no genera aviso', async () => {
    const { id } = await ctx.request();
    await ctx.decide(id, 'cancelled');

    expect(await types(ctx.andrea)).toEqual([]);
  });

  it('una operación rechazada no avisa', async () => {
    const { id } = await ctx.request();
    await expect(ctx.decide(id, 'approved', ctx.carlos)).rejects.toThrow();

    expect(await types(ctx.andrea)).toEqual([]);
  });

  it('NFR-001: si el aviso falla, la solicitud, la aprobación y el desembolso quedan', async () => {
    failNotifications(ctx.notificationRows);

    const { id } = await ctx.request();
    await expect(ctx.decide(id, 'approved')).resolves.toMatchObject({ status: 'approved' });
    await expect(ctx.disburse(id)).resolves.toMatchObject({
      withdrawal: { status: 'disbursed' },
    });

    expect(await ctx.balance()).toBe(20_000);
  });

  it('los aportes no generan aviso', async () => {
    await ctx.contribute(ctx.carlos);

    expect(await types(ctx.maria)).toEqual([]);
  });
});

describe('avisos de fondos (FR-006; D8)', () => {
  const doc = (documentNumber: string): IdentityDocument => ({
    country: 'CO',
    documentType: 'CC',
    documentNumber,
  });

  async function setup() {
    const store = new InMemoryFundStore();
    const users = new InMemoryUserRepository();
    const repository = new InMemoryNotificationsRepository();
    const notifications = new NotificationsService(repository);
    const funds = new FundsService(
      store,
      new UsersService(users, new FundDocumentUsage(store)),
      notifications,
    );
    const account = (name: string, document: IdentityDocument) =>
      users.create({ email: `${name}@example.com`, name, role: 'member', document });
    const maria = await account('maria', doc('10000001'));
    const carlos = await account('carlos', doc('10000002'));
    const fund = await funds.createFund(maria, 'Fondo familiar');

    const invite = (document = carlos.document!) =>
      funds.createInvitation(maria.id, fund.id, { ...document, roles: ['contributor'] });
    const join = async () => {
      const invitation = await invite();
      await funds.respondInvitation(carlos, invitation.id, 'accepted');
      return (await store.members.findByUser(fund.id, carlos.id))!;
    };
    const types = (userId: string) => typesFor(notifications, userId);

    return { store, repository, notifications, funds, fund, maria, carlos, invite, join, types };
  }

  it('invitar avisa a la persona invitada, sin su documento en el mensaje', async () => {
    const ctx = await setup();

    await ctx.invite();

    const [notice] = (await ctx.notifications.list(ctx.carlos.id, PAGE)).items;
    expect(notice).toMatchObject({ type: 'invitation.created', fundId: ctx.fund.id });
    expect(notice.message).not.toContain('10000002');
  });

  it('invitar un documento sin cuenta no falla ni avisa a nadie', async () => {
    const ctx = await setup();
    const spy = jest.spyOn(ctx.repository, 'createMany');

    await ctx.invite(doc('10000009'));

    expect(spy).not.toHaveBeenCalled();
  });

  it('cambiar roles avisa al integrante', async () => {
    const ctx = await setup();
    const { id } = await ctx.join();

    await ctx.funds.updateMember(ctx.maria.id, ctx.fund.id, id, { roles: ['beneficiary'] });

    expect(await ctx.types(ctx.carlos.id)).toContain('member.roles_changed');
    expect(await ctx.types(ctx.maria.id)).toEqual([]);
  });

  it('cambiar los propios permisos no genera aviso', async () => {
    const ctx = await setup();
    const { id } = (await ctx.store.members.findByUser(ctx.fund.id, ctx.maria.id))!;

    await ctx.funds.updateMember(ctx.maria.id, ctx.fund.id, id, {
      permissions: { canContribute: true },
    });

    expect(await ctx.types(ctx.maria.id)).toEqual([]);
  });

  it('NFR-001: si el aviso falla, la invitación y el cambio de roles quedan', async () => {
    const ctx = await setup();
    failNotifications(ctx.repository);

    const { id } = await ctx.join();

    await expect(
      ctx.funds.updateMember(ctx.maria.id, ctx.fund.id, id, { roles: ['beneficiary'] }),
    ).resolves.toMatchObject({ member: { roles: ['beneficiary'] } });
  });
});
