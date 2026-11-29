# Web (`apps/web`)

Nuxt 4 + Vue 3 + Pinia. Registro, inicio y cierre de sesión contra la API.

## Arranque

```bash
npm install --prefix apps/web   # desde la raíz
npm run dev:api                 # terminal 1, puerto 3000
npm run dev:web                 # terminal 2, puerto 3001
```

La URL de la API es `http://localhost:3000/api/v1`; se cambia con la variable
`NUXT_API_BASE_URL`.

## Estructura

```
app/       pages, components, composables, stores, middleware, services
server/    rutas que guardan el token en una cookie httpOnly
shared/    tipos del contrato de la API
specs/     features SDD
```
