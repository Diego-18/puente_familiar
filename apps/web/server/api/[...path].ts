/** Reenvía a la API con la sesión de la cookie (002, D1). Las rutas propias tienen prioridad. */
export default defineEventHandler(async (event) => {
  const method = event.method
  const path = getRouterParam(event, 'path') ?? ''
  if (!isProxyAllowed(method, path)) {
    throw createError({ statusCode: 404, statusMessage: 'Not Found' })
  }

  const token = getSessionToken(event)
  const key = getRequestHeader(event, 'idempotency-key')
  const hasBody = method === 'POST' || method === 'PUT' || method === 'PATCH'

  try {
    return await callApi(event, `/${path}`, {
      method: method as ApiMethod,
      query: getQuery(event),
      body: hasBody ? await readJsonBody(event) : undefined,
      headers: key ? { 'Idempotency-Key': key } : undefined,
      token,
    })
  } catch (error) {
    // Sesión vencida o revocada: la cookie ya no sirve.
    if ((error as { statusCode?: number }).statusCode === 401) clearSessionToken(event)
    throw error
  }
})
