import type { INestApplicationContext } from '@nestjs/common';
import { AuthService } from '../modules/auth/auth.service';
import { PASSWORD_MIN_LENGTH } from '../modules/auth/password.constants';
import { FundsService } from '../modules/funds/funds.service';
import type { FundRole } from '../modules/funds/funds.types';
import type { User } from '../modules/users/users.repository';
import { UsersService } from '../modules/users/users.service';

export const DEMO_FUND_NAME = 'Fondo familiar (demo)';

/** Personas y documentos sintéticos. */
export const DEMO_PEOPLE = {
  maria: { email: 'demo.maria@example.com', name: 'María (demo)', documentNumber: '90000001' },
  carlos: { email: 'demo.carlos@example.com', name: 'Carlos (demo)', documentNumber: '90000002' },
  andrea: { email: 'demo.andrea@example.com', name: 'Andrea (demo)', documentNumber: '90000003' },
} as const;

const INVITEES: { person: 'carlos' | 'andrea'; roles: FundRole[] }[] = [
  { person: 'carlos', roles: ['contributor'] },
  { person: 'andrea', roles: ['beneficiary'] },
];

const FIRST_PAGE = { page: 1, limit: 100 };

/**
 * Crea las cuentas de la demo y un fondo de María con invitaciones pendientes.
 * Es idempotente: lo que ya existe se deja como está.
 */
export async function seedDemo(app: INestApplicationContext, password: string): Promise<void> {
  if (password.length < PASSWORD_MIN_LENGTH) {
    throw new Error(`La contraseña de la demo requiere ${PASSWORD_MIN_LENGTH} caracteres o más`);
  }
  const auth = app.get(AuthService);
  const users = app.get(UsersService);
  const funds = app.get(FundsService);

  const account = async (person: keyof typeof DEMO_PEOPLE): Promise<User> => {
    const { email, name, documentNumber } = DEMO_PEOPLE[person];
    return (
      (await users.findByEmail(email)) ??
      auth.register({ email, name, password, country: 'CO', documentType: 'CC', documentNumber })
    );
  };

  const maria = await account('maria');
  const own = await funds.listFunds(maria.id, FIRST_PAGE);
  const fund =
    own.items.find((item) => item.name === DEMO_FUND_NAME) ??
    (await funds.createFund(maria, DEMO_FUND_NAME));

  for (const { person, roles } of INVITEES) {
    const invitee = await account(person);
    const { items: sent } = await funds.listFundInvitations(maria.id, fund.id, FIRST_PAGE);
    const { items: members } = await funds.listMembers(maria.id, fund.id, FIRST_PAGE);
    const done =
      members.some(({ member }) => member.userId === invitee.id) ||
      sent.some(
        ({ status, document }) =>
          status === 'pending' && document.documentNumber === invitee.document?.documentNumber,
      );
    if (!done) {
      await funds.createInvitation(maria.id, fund.id, { ...invitee.document!, roles });
    }
  }
}
