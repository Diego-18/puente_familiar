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
    <NuxtLink to="/" class="brand"><span class="mark" aria-hidden="true" />Fondo familiar</NuxtLink>
    <button type="button" class="round" aria-label="Salir" :disabled="pending" @click="logout()">
      <AppIcon name="logout" />
    </button>
  </header>

  <main class="page" :class="{ 'with-tabs': auth.user }">
    <FormErrors :messages="errorMessages" />
    <NuxtPage />
  </main>

  <nav v-if="auth.user" class="tabbar" aria-label="Principal">
    <NuxtLink to="/" :class="{ current: route.path !== '/avisos' }">
      <AppIcon name="home" />Inicio
    </NuxtLink>
    <NuxtLink to="/avisos" :class="{ current: route.path === '/avisos' }">
      <span class="with-badge">
        <AppIcon name="bell" />
        <span v-if="unread.count.value" class="badge">
          {{ unread.count.value }}<span class="sr-only"> sin leer</span>
        </span>
      </span>
      Avisos
    </NuxtLink>
  </nav>
</template>
