export default defineEventHandler(async (event): Promise<Session> => {
  const { accessToken, expiresAt, user } = await callApi<NewSession>(event, '/sessions', {
    method: 'POST',
    body: await readJsonBody(event),
  })
  // El token queda en la cookie y nunca llega al JavaScript del navegador.
  storeSessionToken(event, accessToken, expiresAt)
  setResponseStatus(event, 201)
  return { expiresAt, user }
})
