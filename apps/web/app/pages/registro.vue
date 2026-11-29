<script setup lang="ts">
definePageMeta({ guestOnly: true })

const auth = useAuthStore()
const form = reactive({ name: '', email: '', password: '' })
const identity = ref<DocumentInput>({ country: 'CO', documentType: 'CC', documentNumber: '' })
const { pending, errorMessages, submit } = useSubmit(async () => {
  await auth.register({
    ...form,
    ...identity.value,
    documentNumber: normalizeDocumentNumber(identity.value.documentNumber),
  })
  try {
    await auth.login({ email: form.email, password: form.password })
    await navigateTo('/')
  } catch {
    // La cuenta ya existe: repetir el registro daría conflicto.
    await navigateTo('/login')
  }
})
</script>

<template>
  <AuthShell title="Crear cuenta">
    <form class="card" method="post" @submit.prevent="submit()">
      <label for="name">Nombre</label>
      <input
        id="name" v-model="form.name" type="text" autocomplete="name"
        required minlength="2" maxlength="100"
      >

      <label for="email">Correo</label>
      <input id="email" v-model="form.email" type="email" autocomplete="email" required maxlength="254">

      <label for="password">Contraseña (mínimo 8 caracteres)</label>
      <input
        id="password" v-model="form.password" type="password"
        autocomplete="new-password" required minlength="8" maxlength="128"
      >

      <DocumentFields v-model="identity" />
      <p class="muted">Tu familia usa este documento para invitarte. Los demás solo ven los últimos dígitos.</p>

      <FormErrors :messages="errorMessages" />
      <button type="submit" :disabled="pending">{{ pending ? 'Creando…' : 'Registrarme' }}</button>
    </form>
    <p class="center">¿Ya tienes cuenta? <NuxtLink to="/login">Inicia sesión</NuxtLink></p>
  </AuthShell>
</template>
