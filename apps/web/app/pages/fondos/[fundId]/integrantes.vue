<script setup lang="ts">
import type { FundRole, Invitation, Member } from '#shared/types/funds'
import { fundsService } from '~/services/funds'

const fundId = useRoute().params.fundId as string
const auth = useAuthStore()
const members = ref<Member[]>([])
const invitations = ref<Invitation[]>([])
const isAdmin = computed(() =>
  members.value.some(
    (member) => member.userId === auth.user?.id && member.roles.includes('administrator'),
  ),
)

const { pending: loading, errorMessages: loadErrors, submit: load } = useSubmit(async () => {
  members.value = (await fundsService.members(fundId)).data
  // Solo la administración puede ver las invitaciones.
  invitations.value = isAdmin.value
    ? (await fundsService.pendingInvitations(fundId)).data
    : []
})
onMounted(() => load())

const emptyDocument = (): DocumentInput => ({ country: 'CO', documentType: 'CC', documentNumber: '' })
const invitee = ref(emptyDocument())
const roles = ref<FundRole[]>(['contributor'])
const sent = ref(false)

const { pending, errorMessages, submit: invite } = useSubmit(async () => {
  sent.value = false
  await fundsService.invite(fundId, {
    ...invitee.value,
    documentNumber: normalizeDocumentNumber(invitee.value.documentNumber),
    roles: roles.value,
  })
  invitee.value = emptyDocument()
  roles.value = ['contributor']
  sent.value = true
  await load()
})

const cancel = useSubmit(async (invitationId: string) => {
  await fundsService.answerInvitation(invitationId, 'cancelled')
  await load()
})
</script>

<template>
  <div class="stack">
    <header class="screen-title">
      <NuxtLink :to="`/fondos/${fundId}`" class="round" aria-label="Volver al fondo">
        <AppIcon name="back" />
      </NuxtLink>
      <h1>Integrantes</h1>
    </header>
    <FormErrors :messages="loadErrors" />
    <p v-if="loading && !members.length" class="muted">Cargando…</p>

    <ul class="list">
      <MemberCard
        v-for="member in members" :key="member.id"
        :fund-id="fundId" :member="member" :manage="isAdmin"
        :self="member.userId === auth.user?.id" @changed="load()"
      />
    </ul>

    <template v-if="isAdmin">
      <section v-if="invitations.length" aria-labelledby="pending-title">
        <h2 id="pending-title">Invitaciones sin responder</h2>
        <FormErrors :messages="cancel.errorMessages.value" />
        <ul class="list">
          <li v-for="invitation in invitations" :key="invitation.id" class="item">
            <p class="row">
              <span>
                {{ DOCUMENT_TYPE_LABELS[invitation.document.documentType] }}
                {{ invitation.document.maskedNumber }}
              </span>
              <span class="muted">{{ invitation.roles.map((role) => ROLE_LABELS[role]).join(', ') }}</span>
            </p>
            <button
              type="button" class="secondary" :disabled="cancel.pending.value"
              @click="cancel.submit(invitation.id)"
            >
              Cancelar invitación
            </button>
          </li>
        </ul>
      </section>

      <form class="card" method="post" @submit.prevent="invite()">
        <h2>Invitar a alguien</h2>
        <p class="muted">Verá la invitación al entrar con una cuenta que tenga este documento.</p>
        <DocumentFields v-model="invitee" />
        <RoleCheckboxes v-model="roles" />
        <FormErrors :messages="errorMessages" />
        <p v-if="sent" role="status">Invitación enviada.</p>
        <button type="submit" :disabled="pending || !roles.length">
          {{ pending ? 'Enviando…' : 'Enviar invitación' }}
        </button>
      </form>
    </template>
  </div>
</template>
