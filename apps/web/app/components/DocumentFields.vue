<script setup lang="ts">
const model = defineModel<DocumentInput>({ required: true })
const id = useId()
const countries = Object.keys(COUNTRY_LABELS) as Country[]

/** El tipo siempre pertenece al país elegido (003, FR-002). */
function changeCountry(event: Event) {
  const country = (event.target as HTMLSelectElement).value as Country
  model.value.country = country
  model.value.documentType = DOCUMENT_CATALOG[country][0]!
}
</script>

<template>
  <label :for="`${id}-country`">País del documento</label>
  <select :id="`${id}-country`" :value="model.country" @change="changeCountry">
    <option v-for="country in countries" :key="country" :value="country">
      {{ COUNTRY_LABELS[country] }}
    </option>
  </select>

  <label :for="`${id}-type`">Tipo de documento</label>
  <select :id="`${id}-type`" v-model="model.documentType">
    <option v-for="type in DOCUMENT_CATALOG[model.country]" :key="type" :value="type">
      {{ DOCUMENT_TYPE_LABELS[type] }}
    </option>
  </select>

  <label :for="`${id}-number`">Número de documento</label>
  <input
    :id="`${id}-number`" v-model="model.documentNumber" type="text"
    autocomplete="off" required minlength="4" maxlength="32"
  >
</template>
