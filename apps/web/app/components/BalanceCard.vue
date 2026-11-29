<script setup lang="ts">
import type { Balances, Currency } from '#shared/types/funds'

const props = defineProps<{ balances: Balances }>()
const currency = defineModel<Currency>('currency', { required: true })
const total = computed(() => moneyParts(props.balances.accountingUsdMinor, 'USD'))
</script>

<template>
  <section class="balance" aria-labelledby="balance-title">
    <h2 id="balance-title">Saldo del fondo</h2>
    <p class="amount">
      <span class="code">{{ total.code }}</span>
      <span>{{ total.integer }}<small>{{ total.fraction }}</small></span>
    </p>

    <div class="reference">
      <p v-if="balances.reference">
        ≈ {{ formatMoney(balances.reference.amountMinor, balances.reference.currency) }}
      </p>
      <p v-else>Sin tasas disponibles</p>
      <label for="reference-currency" class="sr-only">Ver aproximado en</label>
      <select id="reference-currency" v-model="currency">
        <option v-for="code in CURRENCIES.filter((item) => item !== 'USD')" :key="code" :value="code">
          {{ code }}
        </option>
      </select>
    </div>

    <p v-if="balances.reference" class="legal">
      Estimado: el fondo está en USD y esto no es dinero disponible en otra moneda.
      Tasa del {{ formatDate(balances.reference.sourceUpdatedAt) }}<template v-if="balances.reference.stale">
        (desactualizada)</template>.
      <RateAttribution :attribution="balances.reference.attribution" />
    </p>
  </section>
</template>
