<script setup lang="ts">
import type { Currency } from '#shared/types/funds'
import { fundsService } from '~/services/funds'

const props = defineProps<{ fundId: string }>()
const emit = defineEmits<{ done: [] }>()

const form = reactive({ amount: '', currency: 'USD' as Currency, note: '' })
const amountMinor = computed(() => parseAmount(form.amount))
const keyring = createKeyring()

const { pending, errorMessages, submit } = useSubmit(async () => {
  if (!amountMinor.value) return
  const body = {
    amountMinor: amountMinor.value,
    currency: form.currency,
    note: form.note.trim() || undefined,
  }
  await fundsService.contribute(props.fundId, body, keyring.keyFor(body))
  keyring.reset()
  emit('done')
})
</script>

<template>
  <form class="card" method="post" @submit.prevent="submit">
    <h2>Aportar</h2>
    <label for="contribution-amount">Monto</label>
    <input
      id="contribution-amount" v-model="form.amount" inputmode="decimal"
      autocomplete="off" placeholder="Ej. 300 o 300,50" required
    >
    <p v-if="form.amount && !amountMinor" class="errors" role="alert">
      Escribe el monto sin separadores de miles.
    </p>

    <label for="contribution-currency">Moneda</label>
    <select id="contribution-currency" v-model="form.currency">
      <option v-for="code in CURRENCIES" :key="code" :value="code">{{ code }}</option>
    </select>

    <label for="contribution-note">Nota (opcional)</label>
    <input id="contribution-note" v-model="form.note" maxlength="280">

    <p class="muted">Es un aporte simulado: no se mueve dinero real.</p>
    <FormErrors :messages="errorMessages" />
    <button type="submit" :disabled="pending || !amountMinor">
      {{ pending ? 'Registrando…' : 'Registrar aporte' }}
    </button>
  </form>
</template>
