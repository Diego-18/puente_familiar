/** Tipos del contrato `002-auth` de la API. */
export interface User {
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

export interface Registration extends Credentials {
  name: string
}
