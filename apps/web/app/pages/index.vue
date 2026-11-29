<script setup lang="ts">
const auth = useAuthStore()
const { pending, errorMessages, submit: logout } = useSubmit(async () => {
  await auth.logout()
  await navigateTo('/login')
})
</script>

<template>
  <div>
    <template v-if="auth.user">
      <h1>Hola, {{ auth.user.name }}</h1>
      <dl>
        <dt>Correo</dt>
        <dd>{{ auth.user.email }}</dd>
        <dt>Rol</dt>
        <dd>{{ auth.user.role === 'admin' ? 'Administrador' : 'Miembro' }}</dd>
      </dl>
      <FormErrors :messages="errorMessages" />
      <button type="button" :disabled="pending" @click="logout">Cerrar sesión</button>
    </template>
  </div>
</template>
