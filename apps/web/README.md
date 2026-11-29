# Web (`apps/web`)

Nuxt 4 + Vue 3 + Pinia. Fondos familiares, aportes, retiros, historial, avisos y
perfil. Para instalar todo el proyecto paso a paso, ver el
[README principal](../../README.md).

## Arranque

Desde la raíz:

```powershell
npm install --prefix apps/web
```

Terminal 1, la API (puerto 3000):

```powershell
npm run dev:api
```

Terminal 2, la web (puerto 3001):

```powershell
npm run dev:web
```

| Variable | Defecto | Uso |
|---|---|---|
| `NUXT_API_BASE_URL` | `http://localhost:3000/api/v1` | URL de la API; solo la usa el servidor de la web |

## Pantallas

| Ruta | Contenido |
|---|---|
| `/login` · `/registro` | Inicio de sesión y registro con documento |
| `/` | Fondos propios e invitaciones |
| `/fondos/:fundId` | Saldos, aportes, retiros e historial del fondo |
| `/fondos/:fundId/integrantes` | Integrantes, roles e invitaciones |
| `/avisos` | Avisos dentro de la aplicación |
| `/perfil` · `/perfil/documento` | Nombre, contraseña y documento |

Las rutas exigen sesión, salvo las marcadas con `guestOnly` (acceso y registro).

## Cómo habla con la API

El navegador nunca llama a la API directamente. El servidor de Nuxt guarda el
token en una cookie `httpOnly` y reenvía solo las operaciones de una lista cerrada
([`server/utils/proxy.ts`](server/utils/proxy.ts)). Al añadir una operación nueva
hay que incluirla allí.

## Estructura

```
app/       pages, components, composables, stores, middleware, services, utils
server/    rutas de sesión, proxy a la API y utilidades
shared/    tipos del contrato de la API
specs/     features SDD
```

`services/` solo hace llamadas HTTP: las reglas de negocio se validan en la API.

## Verificación

```powershell
npm --prefix apps/web run test
```

```powershell
npm --prefix apps/web run typecheck
```

```powershell
npm --prefix apps/web run build
```

Se publica en Netlify: ver [despliegue](../../docs/deployment.md).
