export const DOCUMENT_TYPES = ['CC', 'CE', 'DNI', 'CURP', 'CPF', 'CI', 'PASSPORT'] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

/** Tipos admitidos por país (ISO 3166-1 alfa-2). Un país nuevo se agrega aquí. */
export const DOCUMENT_CATALOG = {
  CO: ['CC', 'CE', 'PASSPORT'],
  AR: ['DNI', 'PASSPORT'],
  MX: ['CURP', 'PASSPORT'],
  BR: ['CPF', 'PASSPORT'],
  VE: ['CI', 'PASSPORT'],
} as const satisfies Record<string, readonly DocumentType[]>;

export type Country = keyof typeof DOCUMENT_CATALOG;
export const COUNTRIES = Object.keys(DOCUMENT_CATALOG) as Country[];

/** Documento de identidad con el número ya normalizado. */
export interface IdentityDocument {
  country: Country;
  documentType: DocumentType;
  documentNumber: string;
}

export function isAllowedDocumentType(country: string, documentType: string): boolean {
  if (!COUNTRIES.includes(country as Country)) return false;
  const allowed: readonly string[] = DOCUMENT_CATALOG[country as Country];
  return allowed.includes(documentType);
}
