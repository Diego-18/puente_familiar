export default defineEventHandler(async (event): Promise<Session> => {
  const token = getSessionToken(event)
  if (!token) throw createError({ statusCode: 401 })

  try {
    return await callApi<Session>(event, '/sessions/current', { token })
  } catch (error) {
    if ((error as { statusCode?: number }).statusCode === 401) clearSessionToken(event)
    throw error
  }
})
