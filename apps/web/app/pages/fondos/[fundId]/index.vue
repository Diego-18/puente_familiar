<script setup lang="ts">
const fundId = useRoute().params.fundId as string
const {
  fund, me, members, balances, withdrawals, movements, hasMore, currency,
  pending, loadingMore, errorMessages, load, loadMore,
} = useFund(fundId)

/** Un solo formulario abierto a la vez. */
const open = ref<'contribute' | 'withdraw' | null>(null)
const toggle = (form: 'contribute' | 'withdraw') => {
  open.value = open.value === form ? null : form
}

async function done() {
  open.value = null
  await load()
}

/** Lo que requiere atención va primero. */
const sorted = computed(() => {
  const waiting = (status: string) => (status === 'pending' || status === 'approved' ? 0 : 1)
  return [...withdrawals.value].sort(
    (a, b) => waiting(a.status) - waiting(b.status) || b.createdAt.localeCompare(a.createdAt),
  )
})
</script>

<template>
  <div class="stack">
    <p><NuxtLink to="/">← Mis fondos</NuxtLink></p>
    <FormErrors :messages="errorMessages" />
    <p v-if="!fund && pending" class="muted">Cargando…</p>

    <template v-if="fund && me && balances">
      <header class="row">
        <h1>{{ fund.name }}</h1>
        <NuxtLink :to="`/fondos/${fundId}/integrantes`">
          Integrantes ({{ members.length }})
        </NuxtLink>
      </header>

      <BalanceCard v-model:currency="currency" :balances="balances" />

      <div class="actions">
        <button
          v-if="me.permissions.canContribute" type="button"
          :aria-expanded="open === 'contribute'" @click="toggle('contribute')"
        >
          Aportar
        </button>
        <button
          v-if="me.permissions.canRequestWithdrawal" type="button" class="secondary"
          :aria-expanded="open === 'withdraw'" @click="toggle('withdraw')"
        >
          Pedir dinero
        </button>
      </div>
      <!-- Quien crea el fondo empieza solo con el rol de administración. -->
      <p v-if="me.roles.includes('administrator') && !me.permissions.canContribute" class="muted">
        ¿Quieres aportar? Añádete el rol «{{ ROLE_LABELS.contributor }}» en
        <NuxtLink :to="`/fondos/${fundId}/integrantes`">Integrantes</NuxtLink>.
      </p>
      <ContributeForm v-if="open === 'contribute'" :fund-id="fundId" @done="done" />
      <WithdrawForm v-if="open === 'withdraw'" :fund-id="fundId" @done="done" />

      <section v-if="sorted.length" aria-labelledby="requests-title">
        <h2 id="requests-title">Solicitudes de dinero</h2>
        <ul class="list">
          <WithdrawalCard
            v-for="withdrawal in sorted" :key="withdrawal.id"
            :fund-id="fundId" :withdrawal="withdrawal" :members="members" :me="me"
            @changed="load()"
          />
        </ul>
      </section>

      <section aria-labelledby="movements-title">
        <h2 id="movements-title">Movimientos</h2>
        <MovementList :movements="movements" :members="members" />
        <button v-if="hasMore" type="button" class="secondary" :disabled="loadingMore" @click="loadMore()">
          Ver más
        </button>
      </section>
    </template>
  </div>
</template>
