/** Estado de un envío o carga: evita dobles envíos y muestra el error. */
export function useSubmit<A extends unknown[]>(action: (...args: A) => Promise<unknown>) {
  const pending = ref(false)
  const errorMessages = ref<string[]>([])

  async function submit(...args: A) {
    if (pending.value) return
    pending.value = true
    errorMessages.value = []
    try {
      await action(...args)
    } catch (error) {
      errorMessages.value = toMessages(error)
    } finally {
      pending.value = false
    }
  }

  return { pending, errorMessages, submit }
}

const FIELD_LABELS: Record<string, string> = {
  name: 'Nombre',
  email: 'Correo',
  password: 'Contraseña',
  currentPassword: 'Contraseña actual',
  newPassword: 'Contraseña nueva',
  country: 'País',
  documentType: 'Tipo de documento',
  documentNumber: 'Número de documento',
  amountMinor: 'Monto',
  usdAmountMinor: 'Monto',
  currency: 'Moneda',
  deliveryCurrency: 'Moneda de entrega',
  note: 'Nota',
  reason: 'Motivo',
  roles: 'Roles',
}

function toMessages(error: unknown): string[] {
  const problem = (error as { data?: { data?: ProblemDetails } }).data?.data
  if (problem?.errors?.length) {
    return problem.errors.map(({ field, message }) => `${FIELD_LABELS[field] ?? field}: ${message}`)
  }
  return [problem?.detail ?? 'No se pudo completar la operación. Inténtelo de nuevo.']
}
