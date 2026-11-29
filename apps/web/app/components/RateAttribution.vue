<script setup lang="ts">
import type { Attribution } from '#shared/types/funds'

defineProps<{ attribution: Attribution }>()
</script>

<template>
  <a :href="attribution.url" target="_blank" rel="noopener noreferrer">{{ attribution.text }}</a>
</template>
