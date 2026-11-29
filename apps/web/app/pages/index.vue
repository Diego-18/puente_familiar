<script setup lang="ts">
import type { Fund, Invitation } from '#shared/types/funds'
import { fundsService } from '~/services/funds'

const auth = useAuthStore()
const funds = ref<Fund[]>([])
const invitations = ref<Invitation[]>([])
const loaded = ref(false)

const { errorMessages: loadErrors, submit: load } = useSubmit(async () => {
  const [fundPage, invitationPage] = await Promise.all([
    fundsService.list(),
    fundsService.myInvitations(),
  ])
  funds.value = fundPage.data
  invitations.value = invitationPage.data
  loaded.value = true
})
onMounted(() => load())

const answer = useSubmit(async (invitationId: string, status: 'accepted' | 'rejected') => {
  await fundsService.answerInvitation(invitationId, status)
  await load()
})

const name = ref('')
const { pending, errorMessages, submit: create } = useSubmit(async () => {
  const fund = await fundsService.create(name.value.trim())
  await navigateTo(`/fondos/${fund.id}`)
})
</script>

<template>
  <div v-if="auth.user" class="stack">
    <header class="screen-title">
      <AppAvatar :name="auth.user.name" />
      <h1>Hola, {{ auth.user.name }}</h1>
    </header>

    <section v-if="!auth.user.document" class="card highlight">
      <h2>Falta tu documento</h2>
      <p>Lo necesitas para crear un fondo o aceptar una invitación.</p>
      <NuxtLink class="button" to="/perfil/documento">Registrar documento</NuxtLink>
    </section>

    <FormErrors :messages="loadErrors" />

    <section v-if="invitations.length" aria-labelledby="invitations-title">
      <h2 id="invitations-title">Te invitaron</h2>
      <FormErrors :messages="answer.errorMessages.value" />
      <ul class="list">
        <li v-for="invitation in invitations" :key="invitation.id" class="item highlight">
          <p class="person">
            <AppAvatar :name="invitation.fundName" />
            <span class="grow">
              <strong>{{ invitation.fundName }}</strong>
              <span class="muted">Para: {{ invitation.roles.map((role) => ROLE_LABELS[role]).join(', ') }}</span>
            </span>
          </p>
          <div class="actions">
            <button
              type="button" :disabled="answer.pending.value"
              @click="answer.submit(invitation.id, 'accepted')"
            >
              Aceptar
            </button>
            <button
              type="button" class="secondary" :disabled="answer.pending.value"
              @click="answer.submit(invitation.id, 'rejected')"
            >
              Rechazar
            </button>
          </div>
        </li>
      </ul>
    </section>

    <section aria-labelledby="funds-title">
      <h2 id="funds-title">Mis fondos</h2>
      <p v-if="!loaded && !loadErrors.length" class="muted">Cargando…</p>
      <div v-else-if="loaded && !funds.length" class="empty">
        <p>Todavía no estás en ningún fondo.</p>
        <p class="muted">Crea uno o pide que te inviten.</p>
      </div>
      <ul class="list">
        <li v-for="fund in funds" :key="fund.id">
          <NuxtLink class="item link" :to="`/fondos/${fund.id}`">
            <AppAvatar :name="fund.name" />
            <strong class="grow">{{ fund.name }}</strong>
            <AppIcon name="next" />
          </NuxtLink>
        </li>
      </ul>
    </section>

    <form v-if="auth.user.document" class="card" method="post" @submit.prevent="create()">
      <label for="fund-name">Crear un fondo nuevo</label>
      <input id="fund-name" v-model="name" placeholder="Ej. Fondo familiar" required maxlength="120">
      <FormErrors :messages="errorMessages" />
      <button type="submit" :disabled="pending || !name.trim()">
        {{ pending ? 'Creando…' : 'Crear fondo' }}
      </button>
    </form>
  </div>
</template>
