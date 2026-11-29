<script setup lang="ts">
import type { FundRole, Member } from '#shared/types/funds'
import { fundsService } from '~/services/funds'

const props = defineProps<{ fundId: string; member: Member; manage: boolean; self: boolean }>()
const emit = defineEmits<{ changed: [] }>()

const roles = ref<FundRole[]>([...props.member.roles])
watch(() => props.member.roles, (next) => (roles.value = [...next]))
const confirmingRemoval = ref(false)

const { pending, errorMessages, submit: save } = useSubmit(async () => {
  await fundsService.updateRoles(props.fundId, props.member.id, roles.value)
  emit('changed')
})
const removal = useSubmit(async () => {
  await fundsService.removeMember(props.fundId, props.member.id)
  emit('changed')
})
</script>

<template>
  <li class="item">
    <p class="person">
      <AppAvatar :name="member.name" />
      <span class="grow">
        <strong>{{ member.name }}<template v-if="self"> (tú)</template></strong>
        <span class="muted">{{ member.document.maskedNumber }}</span>
      </span>
    </p>
    <p class="chips">
      <span v-for="role in member.roles" :key="role" class="chip">{{ ROLE_LABELS[role] }}</span>
    </p>

    <details v-if="manage">
      <summary>Cambiar<span class="sr-only"> a {{ member.name }}</span></summary>
      <form method="post" @submit.prevent="save">
        <RoleCheckboxes v-model="roles" />
        <FormErrors :messages="[...errorMessages, ...removal.errorMessages.value]" />
        <button type="submit" :disabled="pending || !roles.length">Guardar roles</button>
        <button
          v-if="!confirmingRemoval" type="button" class="secondary"
          @click="confirmingRemoval = true"
        >
          Retirar del fondo
        </button>
        <button
          v-else type="button" class="danger" :disabled="removal.pending.value"
          @click="removal.submit()"
        >
          Sí, retirar a {{ member.name }}
        </button>
      </form>
    </details>
  </li>
</template>
