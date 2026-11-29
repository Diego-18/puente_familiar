<script setup lang="ts">
defineProps<{ title: string }>()
</script>

<template>
  <div class="stack">
    <div class="hero">
      <div>
        <p class="brand"><span class="mark" aria-hidden="true" />Puente Familiar</p>
        <p class="descriptor">Gestión financiera familiar transfronteriza</p>
      </div>
      <p class="hero-title">La plata de la familia, <em>clara para todos.</em></p>
    </div>
    <h1>{{ title }}</h1>
    <slot />
  </div>
</template>
