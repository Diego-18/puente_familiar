import { fundsService } from '~/services/funds'

/** Contador de avisos sin leer, compartido por la cabecera y la pantalla de avisos. */
export function useUnread() {
  const count = useState('unread', () => 0)

  async function refresh() {
    try {
      count.value = (await fundsService.unreadCount()).unread
    } catch {
      // El contador es informativo: si falla, la pantalla sigue funcionando.
    }
  }

  return { count, refresh }
}
