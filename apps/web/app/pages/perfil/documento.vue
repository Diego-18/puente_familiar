<script setup lang="ts">
import { authService } from '~/services/auth'

const auth = useAuthStore()
const form = ref<DocumentInput>({ country: 'CO', documentType: 'CC', documentNumber: '' })

const { pending, errorMessages, submit } = useSubmit(async () => {
  await authService.setDocument(auth.user!.id, {
    ...form.value,
    documentNumber: normalizeDocumentNumber(form.value.documentNumber),
  })
  await auth.reload()
  await navigateTo('/')
})
</script>

<template>
  <div class="stack">
    <header class="screen-title">
      <NuxtLink to="/" class="round" aria-label="Volver al inicio"><AppIcon name="back" /></NuxtLink>
      <h1>Mi documento</h1>
    </header>
    <p v-if="auth.user?.document" class="muted">
      Registrado: {{ DOCUMENT_TYPE_LABELS[auth.user.document.documentType] }}
      {{ auth.user.document.maskedNumber }}
    </p>
    <form class="card" method="post" @submit.prevent="submit()">
      <DocumentFields v-model="form" />
      <FormErrors :messages="errorMessages" />
      <button type="submit" :disabled="pending">{{ pending ? 'Guardando…' : 'Guardar documento' }}</button>
    </form>
  </div>
</template>
