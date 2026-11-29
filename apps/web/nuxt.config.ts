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
    head: {
      title: 'Puente Familiar · Gestión financiera familiar transfronteriza',
      htmlAttrs: { lang: 'es' },
      meta: [{ name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' }],
      link: [
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap',
        },
      ],
    },
  },
})
