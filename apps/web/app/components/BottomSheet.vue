<script setup lang="ts">
defineProps<{ title: string }>()
const emit = defineEmits<{ close: [] }>()

const dialog = ref<HTMLDialogElement>()
const id = useId()
// `showModal` atrapa el foco y cierra con Escape (004, D3).
onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog
    ref="dialog" class="sheet" :aria-labelledby="id"
    @close="emit('close')" @click.self="dialog?.close()"
  >
    <div class="sheet-body">
      <header class="row">
        <h2 :id="id">{{ title }}</h2>
        <button type="button" class="round" aria-label="Cerrar" @click="dialog?.close()">
          <AppIcon name="close" />
        </button>
      </header>
      <slot />
    </div>
  </dialog>
</template>
