/** Cliente HTTP de la sesión. Sin lógica de negocio. */
export const authService = {
  register: (body: Registration) => $fetch('/api/registrations', { method: 'POST', body }),
  login: (body: Credentials) => $fetch<Session>('/api/sessions', { method: 'POST', body }),
  logout: () => $fetch('/api/sessions/current', { method: 'DELETE' }),
  updateProfile: (userId: string, body: { name: string }) =>
    $fetch<unknown>(`/api/users/${userId}/profile` as string, { method: 'PATCH', body }),
  changePassword: (userId: string, body: { currentPassword: string; newPassword: string }) =>
    $fetch<unknown>(`/api/users/${userId}/password` as string, { method: 'PUT', body }),
  setDocument: (userId: string, body: DocumentInput) =>
    $fetch<unknown>(`/api/users/${userId}/document` as string, { method: 'PUT', body }),
  // `useRequestFetch` reenvía la cookie durante el renderizado en servidor.
  current: (request: ReturnType<typeof useRequestFetch>) =>
    request<Session>('/api/sessions/current'),
}
