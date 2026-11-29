<script setup lang="ts">
import type { Notification } from '#shared/types/funds'
import { fundsService } from '~/services/funds'

const unread = useUnread()
const notifications = ref<Notification[]>([])
const loaded = ref(false)

const { errorMessages, submit: load } = useSubmit(async () => {
  notifications.value = (await fundsService.notifications()).data
  loaded.value = true
})
onMounted(() => load())

/** Quien recibe una invitación todavía no puede entrar al fondo: la responde en el inicio. */
const destination = ({ type, fundId }: Notification) =>
  type === 'invitation.created' || !fundId ? '/' : `/fondos/${fundId}`

const { errorMessages: openErrors, submit: open } = useSubmit(async (item: Notification) => {
  if (!item.read) {
    await fundsService.markRead(item.id)
    item.read = true
    await unread.refresh()
  }
  await navigateTo(destination(item))
})
</script>

<template>
  <div class="stack">
    <h1>Avisos</h1>
    <FormErrors :messages="[...errorMessages, ...openErrors]" />
    <p v-if="loaded && !notifications.length" class="muted">No tienes avisos.</p>
    <ul class="list">
      <li v-for="item in notifications" :key="item.id">
        <button type="button" class="notice" :class="{ unread: !item.read }" @click="open(item)">
          <span class="avatar" aria-hidden="true"><AppIcon :name="item.read ? 'check' : 'bell'" /></span>
          <span class="grow">
            <span><span v-if="!item.read" class="sr-only">Sin leer: </span>{{ item.message }}</span>
            <span class="muted">{{ formatDate(item.createdAt) }}</span>
          </span>
        </button>
      </li>
    </ul>
  </div>
</template>
