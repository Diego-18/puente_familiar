# Despliegue: web en Netlify, API en Railway

Estado: aprobado en conversación el 2026-11-29.

## Intención
Publicar la demo: `apps/web` en Netlify y `apps/api` en Railway, desplegando
ambas desde GitHub con cada push a `master`.

## Alcance
- **Objetivo:** configuración versionada en el repo, migraciones automáticas antes
  de arrancar la API y base de producción limpia.
- **Fuera de alcance:** CI, dominios propios, `trust proxy`, cierre de Swagger.
- **A evitar:** secretos en el repo; producción sobre la base con datos de prueba.

## Enfoques
| Enfoque | A cambio |
|---|---|
| **Desde GitHub (elegido)** | Hay que autorizar el repo en Railway y Netlify |
| Manual con las CLI | Instalar herramientas y repetir en cada cambio |

## Diseño
1. Dockerfile de la API: la imagen final incluye Prisma CLI, `prisma/` y
   `prisma.config.ts`.
2. `apps/api/railway.json`: build con Dockerfile, `prisma migrate deploy` antes de
   arrancar, comprobación en `/health`.
3. `netlify.toml` en la raíz: base `apps/web`, build Nuxt, publica `dist`.
4. Neon: base de producción vacía; la actual queda para pruebas.
5. Variables en Railway: `DATABASE_URL` (pool), `DIRECT_URL` (directa),
   `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CORS_ORIGINS` (URL de Netlify),
   `NODE_ENV=production`. Los secretos los introduce el dueño del proyecto.
6. Variable en Netlify: `NUXT_API_BASE_URL` (URL de Railway + `/api/v1`).

## Riesgo aceptado
Las peticiones llegan a la API desde Netlify, así que el límite de 10 intentos por
minuto en registro y sesión puede compartirse entre usuarios.

## Queda a criterio de quien implementa
Versión de Node en Netlify y detalles de la configuración de cada plataforma.
