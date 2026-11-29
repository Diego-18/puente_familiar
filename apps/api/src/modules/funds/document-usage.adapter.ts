import { Inject, Injectable } from '@nestjs/common';
import type { IdentityDocument } from '../../common/documents/document-catalog';
import type { DocumentUsagePort } from '../users/document-usage.port';
import { FUND_STORE, type FundStore } from './funds.repository';

/** Adaptador real del puerto de `009`: los fondos son lo que usa un documento. */
@Injectable()
export class FundDocumentUsage implements DocumentUsagePort {
  constructor(@Inject(FUND_STORE) private readonly store: FundStore) {}

  async isInUse(userId: string, document: IdentityDocument): Promise<boolean> {
    return (
      (await this.store.members.hasActiveMembership(userId)) ||
      (await this.store.invitations.hasPending(document, new Date().toISOString()))
    );
  }

  // Quien creó, aceptó o rechazó algo figura como actor de la auditoría.
  hasFundRecords(userId: string): Promise<boolean> {
    return this.store.audit.hasActor(userId);
  }
}
