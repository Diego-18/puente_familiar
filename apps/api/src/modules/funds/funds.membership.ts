import { NotFoundException } from '@nestjs/common';
import type { MemberRepository } from './funds.repository';
import type { FundMember } from './funds.types';

// Mismo mensaje para lo inexistente y lo ajeno (004, FR-008).
export const FUND_NOT_FOUND = 'No existe un fondo con el id indicado';

export async function requireActiveMember(
  members: MemberRepository,
  fundId: string,
  userId: string,
): Promise<FundMember> {
  const member = await members.findByUser(fundId, userId);
  if (member?.status !== 'active') throw new NotFoundException(FUND_NOT_FOUND);
  return member;
}
