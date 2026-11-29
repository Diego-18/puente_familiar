<script setup lang="ts">
import type { Member, Movement, MovementType } from '#shared/types/funds'

defineProps<{ movements: Movement[]; members: Member[] }>()

/** Solo lo que mueve saldo lleva signo; el resto es informativo. */
const FLOW: Partial<Record<MovementType, { sign: string; icon: 'receive' | 'send'; kind: string }>> = {
  'contribution.created': { sign: '+', icon: 'receive', kind: 'in' },
  'contribution.reversed': { sign: '−', icon: 'send', kind: 'out' },
  'withdrawal.disbursed': { sign: '−', icon: 'send', kind: 'out' },
}
</script>

<template>
  <ul class="feed">
    <li v-for="movement in movements" :key="movement.id">
      <span v-if="FLOW[movement.type]" class="avatar" :data-kind="FLOW[movement.type]!.kind">
        <AppIcon :name="FLOW[movement.type]!.icon" />
      </span>
      <AppAvatar v-else :name="memberName(members, movement.actorId)" />
      <p class="grow">
        <span><strong>{{ memberName(members, movement.actorId) }}</strong> {{ MOVEMENT_LABELS[movement.type] }}</span>
        <span class="muted">
          {{ formatDate(movement.occurredAt) }}<template v-if="movement.summary.simulated"> · Simulado</template>
        </span>
      </p>
      <span
        v-if="movement.summary.usdAmountMinor !== null" class="figure"
        :data-kind="FLOW[movement.type]?.kind ?? 'info'"
      >
        {{ FLOW[movement.type]?.sign }}{{ formatMoney(movement.summary.usdAmountMinor, 'USD') }}
      </span>
    </li>
  </ul>
</template>
