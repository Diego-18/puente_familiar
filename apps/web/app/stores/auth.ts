import { authService } from '~/services/auth'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null)
  const loaded = ref(false)

  async function load() {
    if (loaded.value) return
    try {
      user.value = (await authService.current(useRequestFetch())).user
      loaded.value = true
    } catch (error) {
      user.value = null
      // Si la API no responde se reintenta en la próxima navegación.
      loaded.value = (error as { statusCode?: number }).statusCode === 401
    }
  }

  /** Vuelve a leer la cuenta, por ejemplo tras registrar el documento. */
  async function reload() {
    loaded.value = false
    await load()
  }

  async function login(credentials: Credentials) {
    user.value = (await authService.login(credentials)).user
    loaded.value = true
  }

  async function register(registration: Registration) {
    await authService.register(registration)
  }

  async function logout() {
    await authService.logout()
    user.value = null
  }

  return { user, loaded, load, reload, login, register, logout }
})
