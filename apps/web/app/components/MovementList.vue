<script setup lang="ts">
import type { Member, Movement } from '#shared/types/funds'

defineProps<{ movements: Movement[]; members: Member[] }>()
</script>

<template>
  <ul class="list">
    <li v-for="movement in movements" :key="movement.id" class="item">
      <p class="row">
        <span>
          <strong>{{ memberName(members, movement.actorId) }}</strong>
          {{ MOVEMENT_LABELS[movement.type] }}
        </span>
        <strong v-if="movement.summary.usdAmountMinor !== null">
          {{ formatMoney(movement.summary.usdAmountMinor, 'USD') }}
        </strong>
      </p>
      <p class="muted">
        {{ formatDate(movement.occurredAt) }}<template v-if="movement.summary.simulated"> · Simulado</template>
      </p>
    </li>
  </ul>
</template>
