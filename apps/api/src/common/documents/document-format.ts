import type { FieldError } from '../utils/validation';
import { isAllowedDocumentType, type DocumentType } from './document-catalog';

interface Format {
  pattern: RegExp;
  message: string;
}

// Se validan sobre el número normalizado. Estructura general (009, D2): los
// rangos exactos deben confirmarse con la fuente oficial antes de producción (R4).
const FORMATS: Record<DocumentType, Format> = {
  CC: { pattern: /^\d{6,10}$/, message: 'Debe tener entre 6 y 10 dígitos' },
  CE: { pattern: /^[A-Z0-9]{5,15}$/, message: 'Debe tener entre 5 y 15 letras o dígitos' },
  DNI: { pattern: /^\d{7,8}$/, message: 'Debe tener 7 u 8 dígitos' },
  CURP: {
    pattern: /^[A-Z]{4}\d{6}[A-Z0-9]{8}$/,
    message: 'Debe tener los 18 caracteres de la CURP: 4 letras, 6 dígitos y 8 más',
  },
  CPF: { pattern: /^\d{11}$/, message: 'Debe tener 11 dígitos' },
  CI: { pattern: /^\d{6,9}$/, message: 'Debe tener entre 6 y 9 dígitos, sin letra inicial' },
  PASSPORT: { pattern: /^[A-Z0-9]{5,15}$/, message: 'Debe tener entre 5 y 15 letras o dígitos' },
};

/** Devuelve el primer error del documento, con un mensaje fijo que nunca repite el número. */
export function validateDocument(document: {
  country: string;
  documentType: string;
  documentNumber: string;
}): FieldError | null {
  const { country, documentType, documentNumber } = document;
  if (!isAllowedDocumentType(country, documentType)) {
    return { field: 'documentType', message: 'Tipo de documento no admitido para el país' };
  }

  const { pattern, message } = FORMATS[documentType as DocumentType];
  return pattern.test(documentNumber) ? null : { field: 'documentNumber', message };
}
