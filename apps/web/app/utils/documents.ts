import type { Country, DocumentType } from '../../shared/types/auth'

/** Copia del catálogo de `009`; una prueba comprueba que sea igual (003, D1). */
export const DOCUMENT_CATALOG: Record<Country, DocumentType[]> = {
  CO: ['CC', 'CE', 'PASSPORT'],
  AR: ['DNI', 'PASSPORT'],
  MX: ['CURP', 'PASSPORT'],
  BR: ['CPF', 'PASSPORT'],
  VE: ['CI', 'PASSPORT'],
}

export const COUNTRY_LABELS: Record<Country, string> = {
  CO: 'Colombia',
  AR: 'Argentina',
  MX: 'México',
  BR: 'Brasil',
  VE: 'Venezuela',
}

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  CC: 'Cédula de ciudadanía',
  CE: 'Cédula de extranjería',
  DNI: 'DNI',
  CURP: 'CURP',
  CPF: 'CPF',
  CI: 'Cédula de identidad',
  PASSPORT: 'Pasaporte',
}

export const normalizeDocumentNumber = (value: string) =>
  value.replace(/[\s.-]/g, '').toUpperCase()
