export default defineNuxtConfig({
  compatibilityDate: '2026-11-01',
  modules: ['@pinia/nuxt'],
  css: ['~/assets/css/main.css'],
  // El puerto 3000 lo usa la API.
  devServer: { port: 3001 },
  runtimeConfig: {
    // Solo servidor. Se sobrescribe con NUXT_API_BASE_URL.
    apiBaseUrl: 'http://localhost:3000/api/v1',
  },
  app: {
    head: { title: 'Fondo familiar', htmlAttrs: { lang: 'es' } },
  },
})
