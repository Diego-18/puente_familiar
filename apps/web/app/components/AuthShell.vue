<script setup lang="ts">
defineProps<{ title: string }>()
</script>

<template>
  <div class="stack">
    <div class="hero">
      <p class="brand"><span class="mark" aria-hidden="true" />Fondo familiar</p>
      <p class="hero-title">La plata de la familia, <em>clara para todos.</em></p>
    </div>
    <h1>{{ title }}</h1>
    <slot />
  </div>
</template>
