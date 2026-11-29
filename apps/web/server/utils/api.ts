import type { H3Event } from 'h3'

const SESSION_COOKIE = 'session'

export type ApiMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'strict' as const,
  secure: !import.meta.dev,
  path: '/',
})

export const getSessionToken = (event: H3Event) => getCookie(event, SESSION_COOKIE)

export const storeSessionToken = (event: H3Event, token: string, expiresAt: string) =>
  setCookie(event, SESSION_COOKIE, token, { ...cookieOptions(), expires: new Date(expiresAt) })

export const clearSessionToken = (event: H3Event) =>
  deleteCookie(event, SESSION_COOKIE, cookieOptions())

/** Solo JSON: un formulario enviado desde otro sitio no puede usar este tipo. */
export async function readJsonBody(event: H3Event) {
  if (!getRequestHeader(event, 'content-type')?.startsWith('application/json')) {
    throw createError({ statusCode: 415, statusMessage: 'Unsupported Media Type' })
  }
  return readBody<Record<string, unknown>>(event)
}

/** Llama a la API y reenvía al navegador su estado y su Problem Details. */
export async function callApi<T>(
  event: H3Event,
  path: string,
  options: {
    method?: ApiMethod
    body?: Record<string, unknown>
    query?: Record<string, unknown>
    headers?: Record<string, string>
    token?: string
  } = {},
): Promise<T> {
  const { apiBaseUrl } = useRuntimeConfig(event)
  const { token, headers, ...request } = options

  try {
    return (await $fetch(path, {
      baseURL: apiBaseUrl,
      headers: { ...headers, ...(token && { Authorization: `Bearer ${token}` }) },
      ...request,
    })) as T
  } catch (error) {
    const { response, data } = error as { response?: { status: number }; data?: ProblemDetails }
    const status = response?.status ?? 502
    throw createError({
      statusCode: status,
      data: data ?? { status, detail: 'No se pudo contactar con la API' },
    })
  }
}
