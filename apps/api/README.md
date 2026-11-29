# API (`apps/api`)

API REST base construida con **NestJS 11** siguiendo buenas prácticas REST y la
metodología **Spec-Driven Development (SDD)**: primero la especificación, luego
el plan, después las tareas y finalmente el código.

## Inicio rápido

Guía completa de instalación: [README principal](../../README.md).

```powershell
npm install --prefix apps/api
```

```powershell
npm run dev:api
```

- API: `http://localhost:3000/api/v1`
- Swagger: `http://localhost:3000/api/docs`
- Salud: `http://localhost:3000/health`

Sin `.env` la API arranca con datos en memoria. Para usar PostgreSQL, define
`DATABASE_URL` y `DIRECT_URL` en `apps/api/.env` y ejecuta, desde `apps/api/`:

| Script | Uso |
| --- | --- |
| `npm run db:deploy` | Aplicar las migraciones |
| `npm run db:status` | Ver el estado de las migraciones |
| `npm run db:generate` | Regenerar el cliente de Prisma |
| `npm run db:seed:demo` | Datos de demostración (requiere `DEMO_PASSWORD`) |

Verificación completa:

```powershell
npm --prefix apps/api run test:all
```

## Metodología SDD

El orden es obligatorio y cada fase deja un artefacto verificable:

| Fase | Comando | Artefacto | Pregunta que responde |
| --- | --- | --- | --- |
| 1. Especificar | `/specify` | `specs/<NNN-slug>/spec.md` | ¿QUÉ y POR QUÉ? |
| 2. Planificar | `/plan` | `plan.md`, `contracts/openapi.yaml`, `data-model.md`, `research.md` | ¿CÓMO? |
| 3. Descomponer | `/tasks` | `tasks.md` | ¿EN QUÉ ORDEN? |
| 4. Implementar | `/implement` | código + pruebas | ¿HECHO? |

Las reglas no negociables están en
[`.specify/memory/constitution.md`](../../.specify/memory/constitution.md). Las
plantillas, en [`.specify/templates/`](../../.specify/templates/). El flujo completo
y sus gates, en [`CONTRIBUTING.md`](CONTRIBUTING.md).

**Feature de referencia**: [`specs/001-users-crud/`](specs/001-users-crud/) —
especificación, contrato OpenAPI, plan, tareas y código del recurso `Users`.
El contrato OpenAPI se escribió **antes** que el controlador; los DTOs de
Swagger deben coincidir con él.

## Estructura

```
apps/api/
├── prisma/              # esquema y migraciones (única fuente)
├── specs/               # features SDD, contratos y specs as-built
├── src/
│   ├── main.ts          # bootstrap (usa configureApp)
│   ├── app.module.ts    # módulo raíz: filtros, interceptores y guards globales
│   ├── common/          # config, base de datos, documentos, errores, logs
│   ├── modules/         # auth, users, funds, exchange-rates, contributions,
│   │                    # withdrawals, ledger, notifications, health
│   └── seed/            # datos de demostración
├── test/                # pruebas E2E
└── Dockerfile           # imagen de producción
```

Regla de dependencias: `controller → service → repository (puerto)`. Cada
repositorio tiene un adaptador Prisma (con `DATABASE_URL`) y otro en memoria.

## Convenciones REST

- Recursos plurales en `kebab-case`, versionados en la URI (`/api/v1/...`).
- `GET` 200 · `POST` 201 + `Location` · `PUT`/`PATCH` 200 · `DELETE` 204 sin cuerpo.
- `404` inexistente · `409` conflicto · `422` validación de cuerpo · `400`
  sintaxis inválida · `429` rate limit.
- Paginación en query string: `page` (desde 1) y `limit` (máx. 100), con
  `meta: { page, limit, total, totalPages }`.
- Los errores son **RFC 7807** (`application/problem+json`):

```json
{
  "type": "about:blank",
  "title": "Unprocessable Entity",
  "status": 422,
  "detail": "La petición contiene campos inválidos",
  "instance": "/api/v1/users",
  "requestId": "7f3e1a9c-2b4d-4e6f-8a0b-1c2d3e4f5a6b",
  "errors": [{ "field": "email", "message": "Debe ser un correo electrónico válido" }]
}
```

- Toda respuesta incluye `X-Request-Id` para correlacionar logs.
- Validación estricta en el límite: `whitelist`, `forbidNonWhitelisted` y
  `transform`. DTOs de respuesta explícitos; la entidad nunca se devuelve cruda.

## Endpoints

Lista completa en [`docs/api.md`](../../docs/api.md). El contrato de cada uno está
en `specs/<NNN-slug>/contracts/openapi.yaml` y las reglas en
[`docs/business-rules.md`](../../docs/business-rules.md).

## Configuración

| Variable | Defecto | Uso |
| --- | --- | --- |
| `NODE_ENV` | `development` | Entorno |
| `PORT` | `3000` | Puerto HTTP |
| `API_PREFIX` | `api/v1` | Prefijo de la API |
| `CORS_ORIGINS` | `*` | Orígenes permitidos (separados por comas). En producción, nunca `*` |
| `THROTTLE_TTL` | `60` | Ventana de rate limit en segundos |
| `THROTTLE_LIMIT` | `100` | Peticiones por ventana |
| `BODY_LIMIT` | `1mb` | Tamaño máximo del cuerpo |
| `LOG_LEVEL` | `info` | Nivel de log |
| `SESSION_TTL_SECONDS` | `28800` | Duración de la sesión en segundos |
| `ADMIN_EMAIL` | — | Correo del administrador inicial (junto con la clave) |
| `ADMIN_PASSWORD` | — | Clave del administrador inicial, 8 a 128 caracteres |
| `DATABASE_URL` | — | PostgreSQL de la aplicación (pool). Obligatoria en producción |
| `DIRECT_URL` | — | Conexión directa, la usa Prisma para migrar |
| `DEMO_PASSWORD` | — | Solo para `db:seed:demo` |

Las variables se validan al arrancar con Zod; si alguna es inválida, el proceso
falla inmediatamente. Nunca se versiona `.env`, solo `.env.example`.

## Autenticación

| Método | Ruta | Acceso | Éxito |
| --- | --- | --- | --- |
| `POST` | `/api/v1/registrations` | Público | 201, cuenta `member` |
| `POST` | `/api/v1/sessions` | Público | 201 con `accessToken` |
| `GET` | `/api/v1/sessions/current` | Con sesión | 200 |
| `DELETE` | `/api/v1/sessions/current` | Con sesión | 204 |

Las rutas protegidas esperan `Authorization: Bearer <accessToken>`. Todo
`/api/v1/users` exige rol `admin`, salvo el perfil, la contraseña y el documento
propios. Para tener un administrador, define `ADMIN_EMAIL` y `ADMIN_PASSWORD`
antes de arrancar. Registro, inicio de sesión, contraseña y documento admiten 10
peticiones por minuto y origen.

## Pruebas

```bash
npm run test          # unitarias
npm run test:e2e      # endpoints con Supertest, en memoria
npm run test:cov      # cobertura
npm run test:all      # typecheck + lint + unitarias + e2e + build
```

Los E2E usan el mismo `configureApp()` que producción. Algunas suites pueden
ejecutarse contra la base de `.env` con `FUNDS_E2E_DATABASE=1` o
`EXCHANGE_RATES_E2E_DATABASE=1`. **Dejan datos sintéticos**: nunca apuntar a
producción.

## Añadir un módulo nuevo

1. `/specify` → crea `specs/<NNN-slug>/spec.md` (sin tecnología).
2. `/plan` → escribe `plan.md` y `contracts/openapi.yaml` antes que código.
3. `/tasks` → descompone en tareas con IDs `T0xx`.
4. `/implement` → sigue el patrón de un módulo existente, marca tareas y
   ejecuta `npm run test:all`.

Registro de features: [`specs/INDEX.md`](specs/INDEX.md).

## Despliegue

La API se publica en Render con [`render.yaml`](../../render.yaml): ver
[despliegue](../../docs/deployment.md).
