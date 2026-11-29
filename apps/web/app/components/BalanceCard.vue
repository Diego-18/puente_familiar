<script setup lang="ts">
import type { Balances, Currency } from '#shared/types/funds'

defineProps<{ balances: Balances }>()
const currency = defineModel<Currency>('currency', { required: true })
</script>

<template>
  <section class="card balance" aria-labelledby="balance-title">
    <h2 id="balance-title">Saldo del fondo</h2>
    <p class="amount">{{ formatMoney(balances.accountingUsdMinor, 'USD') }}</p>

    <div class="reference">
      <label for="reference-currency">Ver aproximado en</label>
      <select id="reference-currency" v-model="currency">
        <option v-for="code in CURRENCIES.filter((item) => item !== 'USD')" :key="code" :value="code">
          {{ code }}
        </option>
      </select>
    </div>

    <template v-if="balances.reference">
      <p>≈ {{ formatMoney(balances.reference.amountMinor, balances.reference.currency) }}</p>
      <p class="muted">
        Estimado: el fondo está en USD y esto no es dinero disponible en otra moneda.
        Tasa del {{ formatDate(balances.reference.sourceUpdatedAt) }}<template v-if="balances.reference.stale">
          (desactualizada)</template>.
        <RateAttribution :attribution="balances.reference.attribution" />
      </p>
    </template>
    <p v-else class="muted">Ahora no hay tasas de cambio disponibles.</p>
  </section>
</template>
