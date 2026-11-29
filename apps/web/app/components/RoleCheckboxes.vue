<script setup lang="ts">
import type { FundRole } from '#shared/types/funds'

const roles = defineModel<FundRole[]>({ required: true })
const options = Object.keys(ROLE_LABELS) as FundRole[]
</script>

<template>
  <fieldset>
    <legend>¿Qué puede hacer?</legend>
    <label v-for="role in options" :key="role" class="check">
      <input v-model="roles" type="checkbox" :value="role">
      {{ ROLE_LABELS[role] }}
    </label>
  </fieldset>
</template>
