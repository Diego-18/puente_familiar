# Despliegue

Web en Netlify y API en Render. Ambas se despliegan desde GitHub con cada push a
`master`. La base de datos es PostgreSQL en Neon.

Los secretos se escriben solo en los paneles de cada plataforma, nunca en el repo.

## Orden en el primer despliegue

1. Base de datos de producción en Neon (vacía y separada de la de pruebas).
2. API en Render; anotar su URL `onrender.com`.
3. Web en Netlify con la URL de la API.
4. Volver a Render y fijar `CORS_ORIGINS` con la URL de la web.

## API en Render

En Render: **New → Blueprint**, conectar el repositorio y elegir `master`.
[`render.yaml`](../render.yaml) define el servicio: plan gratuito, región Ohio
(junto a la base), build con [`Dockerfile`](../apps/api/Dockerfile) y
comprobación en `/health`. Render pide al crearlo las variables sin valor.

Las migraciones se ejecutan al arrancar el contenedor, porque el plan gratuito no
admite comando previo al despliegue. Si una falla, la API no inicia y sigue activa
la versión anterior.

Variables:

| Variable | Contenido |
|---|---|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | Conexión de Neon **con pool** (host con `-pooler`) |
| `DIRECT_URL` | Conexión de Neon **directa**, para las migraciones |
| `ADMIN_EMAIL` | Correo del administrador inicial |
| `ADMIN_PASSWORD` | Contraseña propia del administrador (ver longitud mínima en `password.constants.ts`) |
| `CORS_ORIGINS` | URL de la web, sin barra final. Hasta conocerla, `https://pendiente.invalid` (nunca vacía ni `*`) |

`PORT` lo asigna Render. El resto tiene valores por defecto en
[`env.schema.ts`](../apps/api/src/common/config/env.schema.ts).

## Web en Netlify

Importar el repositorio y elegir la rama `master`.
[`netlify.toml`](../netlify.toml) ya define la carpeta base, el build y la versión
de Node.

| Variable | Contenido |
|---|---|
| `NUXT_API_BASE_URL` | URL pública de la API terminada en `/api/v1` |

Tras cambiarla hay que volver a desplegar.

## Comprobación

1. `<url-api>/health` responde `200`.
2. En la web: registrarse, recargar la página (la sesión se mantiene) y crear un
   fondo.

## Limitaciones conocidas

- El plan gratuito de Render duerme la API tras 15 minutos sin tráfico y tarda
  cerca de un minuto en despertar. Antes de una demo, abrir `<url-api>/health`.
- La API ve las peticiones como venidas de los servidores de Netlify: el límite de
  10 intentos por minuto en registro y sesión puede compartirse entre usuarios.
- La documentación Swagger (`<url-api>/api/docs`) es pública.
- No hay CI: un push a `master` se despliega sin ejecutar pruebas. Ejecutar
  `npm run test:all` antes.
