/** Estado de envío de un formulario: evita dobles envíos y muestra el error. */
export function useSubmit(action: () => Promise<unknown>) {
  const pending = ref(false)
  const errorMessages = ref<string[]>([])

  async function submit() {
    if (pending.value) return
    pending.value = true
    errorMessages.value = []
    try {
      await action()
    } catch (error) {
      errorMessages.value = toMessages(error)
    } finally {
      pending.value = false
    }
  }

  return { pending, errorMessages, submit }
}

function toMessages(error: unknown): string[] {
  const problem = (error as { data?: { data?: ProblemDetails } }).data?.data
  if (problem?.errors?.length) {
    return problem.errors.map(({ field, message }) => `${field}: ${message}`)
  }
  return [problem?.detail ?? 'No se pudo completar la operación. Inténtelo de nuevo.']
}
