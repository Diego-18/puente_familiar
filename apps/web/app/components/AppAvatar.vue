<script setup lang="ts">
defineProps<{ name: string }>()
</script>

<template>
  <span class="avatar" :data-tone="avatarTone(name)" aria-hidden="true">{{ initials(name) }}</span>
</template>
