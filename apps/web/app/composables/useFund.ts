import type { Balances, Currency, Fund, Member, Movement, Withdrawal } from '#shared/types/funds'
import { fundsService } from '~/services/funds'

/** Datos de la pantalla de un fondo, leídos solo en el navegador (002, D2 y D3). */
export function useFund(fundId: string) {
  const auth = useAuthStore()
  const fund = ref<Fund | null>(null)
  const members = ref<Member[]>([])
  const balances = ref<Balances | null>(null)
  const withdrawals = ref<Withdrawal[]>([])
  const movements = ref<Movement[]>([])
  const hasMore = ref(false)
  const currency = ref<Currency>('COP')
  let page = 1

  const me = computed(() => members.value.find((member) => member.userId === auth.user?.id))

  async function loadBalances() {
    try {
      balances.value = await fundsService.balances(fundId, currency.value)
    } catch (error) {
      // Sin tasas (`503`) el saldo contable se sigue mostrando (D8).
      if ((error as { statusCode?: number }).statusCode !== 503) throw error
      balances.value = await fundsService.balances(fundId)
    }
  }

  const { pending, errorMessages, submit: load } = useSubmit(async () => {
    const [found, memberPage, withdrawalPage, movementPage] = await Promise.all([
      fundsService.find(fundId),
      fundsService.members(fundId),
      fundsService.withdrawals(fundId),
      fundsService.movements(fundId, 1),
      loadBalances(),
    ])
    fund.value = found
    members.value = memberPage.data
    withdrawals.value = withdrawalPage.data
    movements.value = movementPage.data
    page = 1
    hasMore.value = movementPage.meta.totalPages > 1
  })

  const { pending: loadingMore, submit: loadMore } = useSubmit(async () => {
    const next = await fundsService.movements(fundId, page + 1)
    page += 1
    movements.value.push(...next.data)
    hasMore.value = page < next.meta.totalPages
  })

  watch(currency, () => load())
  onMounted(load)

  return {
    fund,
    me,
    members,
    balances,
    withdrawals,
    movements,
    hasMore,
    currency,
    pending,
    loadingMore,
    errorMessages,
    load,
    loadMore,
  }
}
