<script setup lang="ts">
const auth = useAuthStore()
const route = useRoute()
const unread = useUnread()

const { pending, errorMessages, submit: logout } = useSubmit(async () => {
  await auth.logout()
  unread.count.value = 0
  await navigateTo('/login')
})

onMounted(() => {
  watch(
    () => [route.path, auth.user?.id],
    () => {
      if (auth.user) unread.refresh()
    },
    { immediate: true },
  )
})
</script>

<template>
  <header v-if="auth.user" class="topbar">
    <NuxtLink to="/" class="brand">Fondo familiar</NuxtLink>
    <nav aria-label="Principal">
      <NuxtLink to="/avisos">
        Avisos<span v-if="unread.count.value" class="badge">
          {{ unread.count.value }}<span class="sr-only"> sin leer</span>
        </span>
      </NuxtLink>
      <button type="button" class="link-button" :disabled="pending" @click="logout()">Salir</button>
    </nav>
  </header>
  <main class="page">
    <FormErrors :messages="errorMessages" />
    <NuxtPage />
  </main>
</template>
