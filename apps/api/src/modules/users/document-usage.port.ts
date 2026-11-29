import type { IdentityDocument } from '../../common/documents/document-catalog';

export const DOCUMENT_USAGE_PORT = Symbol('DOCUMENT_USAGE_PORT');

export interface DocumentUsagePort {
  /** `true` si el documento sostiene algo que impide corregirlo (009, FR-007). */
  isInUse(userId: string, document: IdentityDocument): Promise<boolean>;
  /** `true` si la cuenta figura en el historial de algún fondo y no puede borrarse. */
  hasFundRecords(userId: string): Promise<boolean>;
}
