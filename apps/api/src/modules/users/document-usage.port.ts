import { Injectable } from '@nestjs/common';
import type { IdentityDocument } from '../../common/documents/document-catalog';

export const DOCUMENT_USAGE_PORT = Symbol('DOCUMENT_USAGE_PORT');

export interface DocumentUsagePort {
  /** `true` si el documento sostiene algo que impide corregirlo (009, FR-007). */
  isInUse(userId: string, document: IdentityDocument): Promise<boolean>;
}

/** Hasta que existan los fondos nada usa un documento; `004` aporta el adaptador real. */
@Injectable()
export class UnusedDocumentUsage implements DocumentUsagePort {
  async isInUse(): Promise<boolean> {
    return false;
  }
}
