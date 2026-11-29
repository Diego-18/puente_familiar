<script setup lang="ts">
const fundId = useRoute().params.fundId as string
const {
  fund, me, members, balances, withdrawals, movements, hasMore, currency,
  pending, loadingMore, errorMessages, load, loadMore,
} = useFund(fundId)

/** Un solo panel abierto a la vez. */
const open = ref<'contribute' | 'withdraw' | null>(null)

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
    <header class="screen-title">
      <NuxtLink to="/" class="round" aria-label="Volver a mis fondos"><AppIcon name="back" /></NuxtLink>
      <h1>{{ fund?.name ?? 'Fondo' }}</h1>
    </header>
    <FormErrors :messages="errorMessages" />
    <p v-if="!fund && pending" class="muted">Cargando…</p>

    <template v-if="fund && me && balances">
      <BalanceCard v-model:currency="currency" :balances="balances" />

      <div class="quick">
        <button v-if="me.permissions.canContribute" type="button" @click="open = 'contribute'">
          <span class="bubble"><AppIcon name="plus" /></span>Aportar
        </button>
        <button v-if="me.permissions.canRequestWithdrawal" type="button" @click="open = 'withdraw'">
          <span class="bubble"><AppIcon name="send" /></span>Pedir dinero
        </button>
        <NuxtLink :to="`/fondos/${fundId}/integrantes`">
          <span class="bubble"><AppIcon name="people" /></span>Integrantes ({{ members.length }})
        </NuxtLink>
      </div>

      <!-- Quien crea el fondo empieza solo con el rol de administración. -->
      <p v-if="me.roles.includes('administrator') && !me.permissions.canContribute" class="tip">
        ¿Quieres aportar? Añádete el rol «{{ ROLE_LABELS.contributor }}» en
        <NuxtLink :to="`/fondos/${fundId}/integrantes`">Integrantes</NuxtLink>.
      </p>

      <BottomSheet v-if="open === 'contribute'" title="Aportar" @close="open = null">
        <ContributeForm :fund-id="fundId" @done="done" />
      </BottomSheet>
      <BottomSheet v-if="open === 'withdraw'" title="Pedir dinero" @close="open = null">
        <WithdrawForm :fund-id="fundId" @done="done" />
      </BottomSheet>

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
        <button v-if="hasMore" type="button" class="secondary more" :disabled="loadingMore" @click="loadMore()">
          Ver más
        </button>
      </section>
    </template>
  </div>
</template>
