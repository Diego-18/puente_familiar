import { UnprocessableEntityException } from '@nestjs/common';
import type { IdentityDocument } from '../../common/documents/document-catalog';
import { validateDocument } from '../../common/documents/document-format';
import { normalizeDocumentNumber } from '../../common/documents/normalize-document';

export interface DocumentInput {
  country: string;
  documentType: string;
  documentNumber: string;
}

/** Normaliza y valida; el error explica el motivo sin repetir el número (FR-009). */
export function parseIdentityDocument(input: DocumentInput): IdentityDocument {
  const document = {
    country: input.country,
    documentType: input.documentType,
    documentNumber: normalizeDocumentNumber(input.documentNumber),
  };

  const error = validateDocument(document);
  if (error) {
    throw new UnprocessableEntityException({
      message: 'La petición contiene campos inválidos',
      errors: [error],
    });
  }
  return document as IdentityDocument;
}

/** Respuesta genérica: no revela si el documento existe ni de quién es (FR-005). */
export const documentTaken = () =>
  new UnprocessableEntityException('No se pudo completar el registro');
