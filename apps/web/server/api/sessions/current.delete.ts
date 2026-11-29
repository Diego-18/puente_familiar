export default defineEventHandler(async (event) => {
  const token = getSessionToken(event)

  if (token) {
    try {
      await callApi(event, '/sessions/current', { method: 'DELETE', token })
    } catch (error) {
      // Una sesión ya inválida equivale a estar cerrada.
      if ((error as { statusCode?: number }).statusCode !== 401) throw error
    }
  }

  clearSessionToken(event)
  return sendNoContent(event)
})
