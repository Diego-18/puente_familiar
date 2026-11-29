/** Cliente HTTP de la sesión. Sin lógica de negocio. */
export const authService = {
  register: (body: Registration) => $fetch('/api/registrations', { method: 'POST', body }),
  login: (body: Credentials) => $fetch<Session>('/api/sessions', { method: 'POST', body }),
  logout: () => $fetch('/api/sessions/current', { method: 'DELETE' }),
  setDocument: (userId: string, body: DocumentInput) =>
    $fetch<unknown>(`/api/users/${userId}/document` as string, { method: 'PUT', body }),
  // `useRequestFetch` reenvía la cookie durante el renderizado en servidor.
  current: (request: ReturnType<typeof useRequestFetch>) =>
    request<Session>('/api/sessions/current'),
}
