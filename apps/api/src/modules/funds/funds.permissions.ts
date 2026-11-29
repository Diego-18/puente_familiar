import { UnprocessableEntityException } from '@nestjs/common';
import type { MemberChanges } from './funds.service';
import type { FundMember, FundRole, Permissions } from './funds.types';

/** Permisos que cada rol concede al asignarlo (research.md, D2). */
const ROLE_PERMISSIONS: Record<FundRole, (keyof Permissions)[]> = {
  contributor: ['canContribute'],
  beneficiary: ['canRequestWithdrawal'],
  administrator: ['canApproveWithdrawal', 'canViewIndividualContributions'],
};

const granted = (roles: FundRole[]) => roles.flatMap((role) => ROLE_PERMISSIONS[role]);

export function defaultPermissions(roles: FundRole[]): Permissions {
  const permissions: Permissions = {
    canContribute: false,
    canRequestWithdrawal: false,
    canApproveWithdrawal: false,
    canViewIndividualContributions: false,
  };
  for (const key of granted(roles)) permissions[key] = true;
  return permissions;
}

/**
 * Un rol nuevo activa sus permisos y un rol quitado retira los suyos; el resto de
 * ajustes del administrador se conservan. Los permisos indicados mandan.
 */
export function applyChanges(
  member: FundMember,
  { roles = member.roles, permissions: overrides = {} }: MemberChanges,
): Pick<FundMember, 'roles' | 'permissions'> {
  const permissions = { ...member.permissions };
  const kept = granted(roles);
  for (const key of granted(member.roles.filter((role) => !roles.includes(role)))) {
    if (!kept.includes(key)) permissions[key] = false;
  }
  for (const key of granted(roles.filter((role) => !member.roles.includes(role)))) {
    permissions[key] = true;
  }
  // El DTO puede traer las claves no enviadas como `undefined`.
  for (const [key, value] of Object.entries(overrides)) {
    if (value !== undefined) permissions[key as keyof Permissions] = value;
  }

  if (!roles.includes('administrator')) {
    if (overrides.canApproveWithdrawal) {
      throw new UnprocessableEntityException({
        message: 'La petición contiene campos inválidos',
        errors: [
          {
            field: 'permissions.canApproveWithdrawal',
            message: 'Solo puede asignarse al rol administrador',
          },
        ],
      });
    }
    permissions.canApproveWithdrawal = false;
  }
  return { roles, permissions };
}
