/** Tipos de los contratos `002-auth` y `009` de la API. */
export type Country = 'CO' | 'AR' | 'MX' | 'BR' | 'VE'
export type DocumentType = 'CC' | 'CE' | 'DNI' | 'CURP' | 'CPF' | 'CI' | 'PASSPORT'

export interface DocumentInput {
  country: Country
  documentType: DocumentType
  documentNumber: string
}

export interface MaskedDocument {
  country: Country
  documentType: DocumentType
  maskedNumber: string
}

export interface User {
  document: MaskedDocument | null
  id: string
  email: string
  name: string
  role: 'admin' | 'member'
  createdAt: string
  updatedAt: string
}

export interface Session {
  expiresAt: string
  user: User
}

export interface NewSession extends Session {
  accessToken: string
  tokenType: 'Bearer'
}

export interface ProblemDetails {
  status: number
  detail: string
  errors?: { field: string; message: string }[]
}

export interface Credentials {
  email: string
  password: string
}

export interface Registration extends Credentials, DocumentInput {
  name: string
}
