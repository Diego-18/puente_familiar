<script setup lang="ts">
import { authService } from '~/services/auth'

const auth = useAuthStore()

const name = ref(auth.user?.name ?? '')
const nameSaved = ref(false)
const profile = useSubmit(async () => {
  nameSaved.value = false
  await authService.updateProfile(auth.user!.id, { name: name.value.trim() })
  await auth.reload()
  nameSaved.value = true
})

const emptyPasswords = () => ({ current: '', next: '', repeat: '' })
const passwords = ref(emptyPasswords())
const mismatch = computed(
  () => !!passwords.value.repeat && passwords.value.next !== passwords.value.repeat,
)
const passwordSaved = ref(false)
const password = useSubmit(async () => {
  passwordSaved.value = false
  if (mismatch.value) return
  await authService.changePassword(auth.user!.id, {
    currentPassword: passwords.value.current,
    newPassword: passwords.value.next,
  })
  passwords.value = emptyPasswords()
  passwordSaved.value = true
})
</script>

<template>
  <div v-if="auth.user" class="stack">
    <header class="screen-title">
      <AppAvatar :name="auth.user.name" />
      <span class="grow">
        <h1>Mi perfil</h1>
        <span class="muted">{{ auth.user.email }}</span>
      </span>
    </header>

    <form class="card" method="post" @submit.prevent="profile.submit()">
      <h2>Mis datos</h2>
      <label for="profile-name">Nombre</label>
      <input
        id="profile-name" v-model="name" type="text" autocomplete="name"
        required minlength="2" maxlength="100" @input="nameSaved = false"
      >
      <label for="profile-email">Correo</label>
      <input id="profile-email" :value="auth.user.email" type="email" readonly>
      <p class="muted">Es con el que inicias sesión y no se puede cambiar.</p>

      <FormErrors :messages="profile.errorMessages.value" />
      <p v-if="nameSaved" class="success" role="status">Nombre actualizado.</p>
      <button
        type="submit"
        :disabled="profile.pending.value || name.trim().length < 2 || name.trim() === auth.user.name"
      >
        {{ profile.pending.value ? 'Guardando…' : 'Guardar nombre' }}
      </button>
    </form>

    <form class="card" method="post" @submit.prevent="password.submit()">
      <h2>Cambiar contraseña</h2>
      <label for="password-current">Contraseña actual</label>
      <input
        id="password-current" v-model="passwords.current" type="password"
        autocomplete="current-password" required maxlength="128"
      >
      <label for="password-next">Contraseña nueva (mínimo 8 caracteres)</label>
      <input
        id="password-next" v-model="passwords.next" type="password"
        autocomplete="new-password" required minlength="8" maxlength="128"
      >
      <label for="password-repeat">Repite la contraseña nueva</label>
      <input
        id="password-repeat" v-model="passwords.repeat" type="password"
        autocomplete="new-password" required maxlength="128"
      >
      <p v-if="mismatch" class="errors" role="alert">Las contraseñas no coinciden.</p>
      <p class="muted">Se cerrará tu sesión en los demás dispositivos.</p>

      <FormErrors :messages="password.errorMessages.value" />
      <p v-if="passwordSaved" class="success" role="status">Contraseña cambiada.</p>
      <button type="submit" :disabled="password.pending.value || mismatch">
        {{ password.pending.value ? 'Cambiando…' : 'Cambiar contraseña' }}
      </button>
    </form>

    <section aria-labelledby="document-title">
      <h2 id="document-title">Mi documento</h2>
      <NuxtLink class="item link" to="/perfil/documento">
        <span class="grow">
          <template v-if="auth.user.document">
            <strong>{{ DOCUMENT_TYPE_LABELS[auth.user.document.documentType] }}</strong>
            <span class="muted">{{ auth.user.document.maskedNumber }}</span>
          </template>
          <strong v-else>Registrar documento</strong>
        </span>
        <AppIcon name="next" />
      </NuxtLink>
    </section>
  </div>
</template>
