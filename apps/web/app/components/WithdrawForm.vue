<script setup lang="ts">
import type { Conversion, Currency } from '#shared/types/funds'
import { fundsService } from '~/services/funds'

const props = defineProps<{ fundId: string }>()
const emit = defineEmits<{ done: [] }>()

const form = reactive({ amount: '', currency: 'COP' as Currency })
const amountMinor = computed(() => parseAmount(form.amount))
const keyring = createKeyring()

const estimate = ref<Conversion | null>(null)
const estimateFailed = ref(false)
/** En USD no hay conversión que esperar. */
const canConfirm = computed(
  () => !!amountMinor.value && (form.currency === 'USD' || !!estimate.value),
)

// El equivalente se muestra antes de confirmar (FR-004).
watch([amountMinor, () => form.currency], ([amount, currency], _previous, onCleanup) => {
  estimate.value = null
  estimateFailed.value = false
  if (!amount || currency === 'USD') return

  let outdated = false
  const timer = setTimeout(async () => {
    try {
      const conversion = await fundsService.convertFromUsd(currency, amount)
      if (!outdated) estimate.value = conversion
    } catch {
      if (!outdated) estimateFailed.value = true
    }
  }, 400)
  onCleanup(() => {
    outdated = true
    clearTimeout(timer)
  })
})

const { pending, errorMessages, submit } = useSubmit(async () => {
  if (!canConfirm.value) return
  const body = { usdAmountMinor: amountMinor.value!, deliveryCurrency: form.currency }
  await fundsService.requestWithdrawal(props.fundId, body, keyring.keyFor(body))
  keyring.reset()
  emit('done')
})
</script>

<template>
  <form class="card" method="post" @submit.prevent="submit">
    <h2>Pedir dinero</h2>
    <label for="withdraw-amount">Monto en USD</label>
    <input
      id="withdraw-amount" v-model="form.amount" inputmode="decimal"
      autocomplete="off" placeholder="Ej. 100" required
    >
    <p v-if="form.amount && !amountMinor" class="errors" role="alert">
      Escribe el monto sin separadores de miles.
    </p>

    <label for="withdraw-currency">Quiero recibir en</label>
    <select id="withdraw-currency" v-model="form.currency">
      <option v-for="code in CURRENCIES" :key="code" :value="code">{{ code }}</option>
    </select>

    <div aria-live="polite">
      <template v-if="estimate">
        <p>Recibirías ≈ <strong>{{ formatMoney(estimate.convertedMinor, form.currency) }}</strong></p>
        <p class="muted">
          Estimado con la tasa del {{ formatDate(estimate.sourceUpdatedAt) }}<template v-if="estimate.stale">
            (desactualizada)</template>. La cifra final se fija al aprobar.
          <RateAttribution :attribution="estimate.attribution" />
        </p>
      </template>
      <p v-else-if="estimateFailed" class="errors">
        No hay tasa disponible para esa moneda. Inténtalo más tarde.
      </p>
      <p v-else-if="amountMinor && form.currency !== 'USD'" class="muted">Calculando…</p>
    </div>

    <FormErrors :messages="errorMessages" />
    <button type="submit" :disabled="pending || !canConfirm">
      {{ pending ? 'Enviando…' : 'Enviar solicitud' }}
    </button>
  </form>
</template>
