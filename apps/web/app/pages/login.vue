<script setup lang="ts">
definePageMeta({ guestOnly: true })

const auth = useAuthStore()
const form = reactive({ email: '', password: '' })
const { pending, errorMessages, submit } = useSubmit(async () => {
  await auth.login({ ...form })
  await navigateTo('/')
})
</script>

<template>
  <AuthShell title="Iniciar sesión">
    <!-- `method="post"`: si se envía antes de hidratar, la clave no acaba en la URL. -->
    <form class="card" method="post" @submit.prevent="submit()">
      <label for="email">Correo</label>
      <input id="email" v-model="form.email" type="email" autocomplete="email" required maxlength="254">

      <label for="password">Contraseña</label>
      <input
        id="password" v-model="form.password" type="password"
        autocomplete="current-password" required maxlength="128"
      >

      <FormErrors :messages="errorMessages" />
      <button type="submit" :disabled="pending">{{ pending ? 'Entrando…' : 'Entrar' }}</button>
    </form>
    <p class="center">¿No tienes cuenta? <NuxtLink to="/registro">Regístrate</NuxtLink></p>
  </AuthShell>
</template>
