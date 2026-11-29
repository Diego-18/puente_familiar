<script setup lang="ts">
import type { Member, Withdrawal } from '#shared/types/funds'
import { fundsService } from '~/services/funds'

const props = defineProps<{
  fundId: string
  withdrawal: Withdrawal
  members: Member[]
  me: Member
}>()
const emit = defineEmits<{ changed: [] }>()

const actions = computed(() => withdrawalActions(props.withdrawal, props.me))
const rejecting = ref(false)
const reason = ref('')
const keyring = createKeyring()

const { pending, errorMessages, submit: run } = useSubmit(async (action: WithdrawalAction) => {
  const { fundId, withdrawal } = props
  if (action === 'disburse') {
    await fundsService.disburse(fundId, withdrawal.id, keyring.keyFor(withdrawal.id))
  } else {
    const status = ({ approve: 'approved', reject: 'rejected', cancel: 'cancelled' } as const)[action]
    await fundsService.decide(fundId, withdrawal.id, {
      status,
      reason: action === 'reject' ? reason.value.trim() : undefined,
    })
  }
  rejecting.value = false
  emit('changed')
})
</script>

<template>
  <li class="item">
    <p class="person">
      <AppAvatar :name="memberName(members, withdrawal.beneficiaryId)" />
      <span class="grow">
        <strong>{{ memberName(members, withdrawal.beneficiaryId) }}</strong>
        <span class="muted">{{ formatDate(withdrawal.createdAt) }}</span>
      </span>
      <strong class="figure">{{ formatMoney(withdrawal.usdAmountMinor, 'USD') }}</strong>
    </p>
    <p>
      <span class="chip" :data-status="withdrawal.status">{{ WITHDRAWAL_LABELS[withdrawal.status] }}</span>
    </p>

    <p v-if="withdrawal.deliveryAmountMinor !== null && withdrawal.deliveryCurrency !== 'USD'">
      {{ withdrawal.status === 'disbursed' ? 'Entrega simulada' : 'Por entregar' }}:
      {{ formatMoney(withdrawal.deliveryAmountMinor, withdrawal.deliveryCurrency) }}
    </p>
    <p v-else-if="withdrawal.estimate && withdrawal.deliveryCurrency !== 'USD'" class="muted">
      ≈ {{ formatMoney(withdrawal.estimate.deliveryAmountMinor, withdrawal.deliveryCurrency) }}
      (estimado). <RateAttribution :attribution="withdrawal.estimate.attribution" />
    </p>
    <p v-if="withdrawal.rejectionReason" class="muted">Motivo: {{ withdrawal.rejectionReason }}</p>

    <form v-if="rejecting" method="post" @submit.prevent="run('reject')">
      <label :for="`reason-${withdrawal.id}`">Motivo del rechazo</label>
      <input
        :id="`reason-${withdrawal.id}`" v-model="reason" required minlength="3" maxlength="280"
      >
      <div class="actions">
        <button type="submit" class="danger" :disabled="pending">Confirmar rechazo</button>
        <button type="button" class="secondary" @click="rejecting = false">Volver</button>
      </div>
    </form>
    <div v-else-if="actions.length" class="actions">
      <button v-if="actions.includes('approve')" type="button" :disabled="pending" @click="run('approve')">
        Aprobar
      </button>
      <button v-if="actions.includes('reject')" type="button" class="secondary" @click="rejecting = true">
        Rechazar
      </button>
      <button v-if="actions.includes('disburse')" type="button" :disabled="pending" @click="run('disburse')">
        Registrar entrega (simulada)
      </button>
      <button
        v-if="actions.includes('cancel')" type="button" class="secondary"
        :disabled="pending" @click="run('cancel')"
      >
        Cancelar mi solicitud
      </button>
    </div>
    <FormErrors :messages="errorMessages" />
  </li>
</template>
