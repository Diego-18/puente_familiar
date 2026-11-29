/** Privado por defecto: solo las páginas con `guestOnly` se ven sin sesión. */
export default defineNuxtRouteMiddleware(async (to) => {
  const auth = useAuthStore()
  await auth.load()

  if (!auth.user && !to.meta.guestOnly) return navigateTo('/login')
  if (auth.user && to.meta.guestOnly) return navigateTo('/')
})
