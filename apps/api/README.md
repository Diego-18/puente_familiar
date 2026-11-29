# API (`apps/api`)

API REST base construida con **NestJS 11** siguiendo buenas prácticas REST y la
metodología **Spec-Driven Development (SDD)**: primero la especificación, luego
el plan, después las tareas y finalmente el código.

## Inicio rápido

```bash
npm install   # desde apps/api/
cp .env.example .env
npm run start:dev
```

- API: `http://localhost:3000/api/v1`
- Swagger: `http://localhost:3000/api/docs`
- Salud: `http://localhost:3000/health/ready`

Verificación completa:

```bash
npm run test:all   # typecheck + lint + unitarias + e2e + build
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
api/
├── .claude/commands/        # Comandos SDD ejecutables (/specify, /plan, /tasks, /implement)
├── .specify/
│   ├── memory/constitution.md
│   └── templates/
├── specs/001-users-crud/    # Spec → plan → tareas → contrato → checklist
├── src/
│   ├── main.ts              # Bootstrap (usa configureApp)
│   ├── app.module.ts        # Módulo raíz: filtros, interceptores, guard globales
│   ├── common/
│   │   ├── config/          # Validación de entorno con Zod (fail-fast)
│   │   ├── dto/             # Paginación reutilizable
│   │   ├── filters/         # RFC 7807 Problem Details
│   │   ├── interceptors/    # Logging HTTP
│   │   ├── middleware/      # X-Request-Id
│   │   ├── setup.ts         # Pipeline HTTP compartido con los E2E
│   │   └── utils/           # Aplanado de errores de validación
│   └── modules/
│       ├── health/          # /health, /health/live, /health/ready
│       └── users/           # Módulo de referencia (controller/service/repository/dto)
├── test/                    # Pruebas E2E
└── specs/.../contracts/     # Contratos HTTP (fuente de verdad)
```

Regla de dependencias: `controller → service → repository (puerto)`.
El controlador nunca habla con el almacenamiento; `UsersModule` inyecta
`InMemoryUserRepository` bajo el token `USER_REPOSITORY`. Para conectar una BD
real basta con registrar otro proveedor: no cambian ni el servicio ni el
controlador.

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

| Método | Ruta | Descripción | Éxito |
| --- | --- | --- | --- |
| `POST` | `/api/v1/users` | Crear usuario | 201 + `Location` |
| `GET` | `/api/v1/users` | Listar (`page`, `limit`, `search`, `role`) | 200 |
| `GET` | `/api/v1/users/:id` | Obtener por UUID | 200 |
| `PUT` | `/api/v1/users/:id` | Reemplazo completo | 200 |
| `PATCH` | `/api/v1/users/:id` | Actualización parcial | 200 |
| `DELETE` | `/api/v1/users/:id` | Eliminar | 204 |
| `GET` | `/health` · `/health/live` · `/health/ready` | Sondas | 200 |

Ejemplos de uso en [`specs/001-users-crud/quickstart.md`](specs/001-users-crud/quickstart.md).

## Configuración

| Variable | Defecto | Uso |
| --- | --- | --- |
| `NODE_ENV` | `development` | Entorno |
| `PORT` | `3000` | Puerto HTTP |
| `API_PREFIX` | `api/v1` | Prefijo de la API |
| `CORS_ORIGINS` | `*` | Orígenes permitidos (separados por comas) |
| `THROTTLE_TTL` | `60` | Ventana de rate limit en segundos |
| `THROTTLE_LIMIT` | `100` | Peticiones por ventana |
| `BODY_LIMIT` | `1mb` | Tamaño máximo del cuerpo |
| `LOG_LEVEL` | `info` | Nivel de log |
| `SESSION_TTL_SECONDS` | `28800` | Duración de la sesión en segundos |
| `ADMIN_EMAIL` | — | Correo del administrador inicial (junto con la clave) |
| `ADMIN_PASSWORD` | — | Clave del administrador inicial, 8 a 128 caracteres |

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
`/api/v1/users` exige rol `admin`. Para tener un administrador, define
`ADMIN_EMAIL` y `ADMIN_PASSWORD` en tu `.env` antes de arrancar. Cuentas y
sesiones viven en memoria: se pierden al reiniciar.

## Pruebas

```bash
npm run test          # unitarias (servicios)
npm run test:e2e      # endpoints con Supertest
npm run test:cov      # cobertura
npm run test:all      # todo + typecheck + lint + build
```

Los E2E usan el mismo `configureApp()` que producción, de modo que validan el
pipeline real (prefijo, validación, filtro de errores, CORS y `X-Request-Id`).

## Añadir un módulo nuevo

1. `/specify` → crea `specs/<NNN-slug>/spec.md` (sin tecnología).
2. `/plan` → escribe `plan.md` y `contracts/openapi.yaml` antes que código.
3. `/tasks` → descompone en tareas con IDs `T0xx`.
4. `/implement` → copia el patrón de `src/modules/users/`, marca tareas y
   ejecuta `npm run test:all`.

> ⚠️ El repositorio de usuarios es **en memoria**: los datos se pierden al
> reiniciar. Es deliberado para mantener el scaffold portable; el puerto
> `USER_REPOSITORY` es el punto de sustitución.

## Organización del monorepo

- [`docs/architecture-review.md`](../../docs/architecture-review.md) — revisión de la
  propuesta y guardrails obligatorios para futuras specs (ledger, idempotencia,
  estados, módulos, despliegue).
- [`docs/project-structure.md`](../../docs/project-structure.md) — árbol completo con
  `apps/api/` (NestJS) y `apps/web/` (Nuxt 3), más `packages/shared`,
  `infrastructure/` y `docs/`.
- Esta app ya está ubicada en `apps/api/`. El scaffold conserva el recurso
  `Users` de referencia; los módulos de negocio se añadirán tras su spec.
- Las dependencias se instalan manualmente en esta carpeta con `npm install`
  (no desde la raíz).
