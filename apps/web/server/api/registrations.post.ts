export default defineEventHandler(async (event) => {
  const user = await callApi<User>(event, '/registrations', {
    method: 'POST',
    body: await readJsonBody(event),
  })
  setResponseStatus(event, 201)
  return user
})
