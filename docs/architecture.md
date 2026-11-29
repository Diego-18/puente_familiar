# Arquitectura

Foto del sistema a nivel global: stack, convenciones, módulos y riesgos
transversales. Las decisiones y guardrails de negocio están en
[`architecture-review.md`](architecture-review.md); la organización de carpetas
en [`project-structure.md`](project-structure.md); las reglas no negociables en
[`.specify/memory/constitution.md`](../.specify/memory/constitution.md).

**Versión del documento**: 0.2.0 · **Fecha**: 2026-11-28 · **Repo**: `proyecto`

## 1. Resumen ejecutivo

El monorepo tiene una API REST (NestJS 11) y un frontend Nuxt 4 sobre
el que se construirá una demo de fondos familiares. Hoy existe el scaffold base:
recurso `Users` de referencia, pipeline HTTP completo y esqueleto de Nuxt. Los
módulos de negocio (familias, fondos, retiros, tasas, notificaciones) se
incorporarán uno a uno con SDD. Usuarios y sesiones persisten en PostgreSQL
(Neon) cuando se configura; no hay más integraciones externas.

## 2. Stack tecnológico

| Capa | Tecnología |
|---|---|
| API | NestJS 11 + Express 5, Node ≥ 20, TypeScript 5 (`strict`, CommonJS) |
| Web | Nuxt 4 + Vue 3 + Pinia (registro y sesión; ver `apps/web/specs`) |
| Validación | `class-validator` + `class-transformer` vía `ValidationPipe` global |
| Configuración | `@nestjs/config` + Zod (`fail-fast`) |
| Documentación API | `@nestjs/swagger`; contrato fuente de verdad en OpenAPI por feature |
| Persistencia | PostgreSQL (Neon) con Prisma 7 detrás de los puertos de repositorio; en memoria sin `DATABASE_URL` fuera de producción |
| Seguridad HTTP | `helmet`, CORS configurable, `@nestjs/throttler`, límite de body |
| Observabilidad | Interceptor de logs, `X-Request-Id`, Problem Details RFC 7807 |
| Testing | Jest + Supertest; `npm run test:all` = typecheck + lint + unit + e2e + build |
| Dependencias | Proyectos npm independientes por app (`apps/api`, `apps/web`): cada uno con su `package-lock.json` y `node_modules`; sin workspaces ni instalación en la raíz |

## 3. Arquitectura

### 3.1 Estructura de módulos / carpetas

`apps/api/src/main.ts` es el bootstrap y delega el pipeline en
`common/setup.ts::configureApp`; los E2E llaman a esa misma función, de modo que
prueban exactamente lo que se despliega. `AppModule` registra los módulos y los
proveedores globales (filtro, interceptor, guard de throttler).

Un módulo = carpeta con controlador, servicio, repositorio (puerto), DTOs y
pruebas. El controlador nunca accede al almacenamiento directamente. Los
cross-cutting concerns viven en `common/` (`config`, `filters`, `interceptors`,
`middleware`, `dto`, `utils`), no dentro de los métodos de negocio.

### 3.2 Autenticación y autorización

Sesiones con token Bearer y roles `admin`/`member`, con denegación por defecto
([`auth.md`](../apps/api/specs/modules/auth.md)). Las reglas de permisos por rol
de `family_members` y la separación entre aprobar y desembolsar se documentan en
`architecture-review.md` y se implementarán con su propia spec.

### 3.3 Base de datos

Cada repositorio se inyecta mediante un token (`USER_REPOSITORY`,
`CREDENTIAL_REPOSITORY`, `SESSION_REPOSITORY`). Con `DATABASE_URL` se usa el
adaptador Prisma; sin ella, el de memoria (obligatoria en producción). La
aplicación usa la conexión con pool (`DATABASE_URL`) y la CLI la directa
(`DIRECT_URL`); `npm run db:deploy` aplica las migraciones de
`apps/api/prisma/migrations`, única fuente. Los seeds deben ser reproducibles
para la demo. Detalle en
[`003-database-persistence`](../apps/api/specs/003-database-persistence/plan.md).

### 3.4 Capa HTTP / API

- Prefijo global `/api/v1`; Swagger en `/api/docs`; salud fuera del prefijo:
  `/health`, `/health/live`, `/health/ready`.
- Errores como Problem Details (`application/problem+json`) con `X-Request-Id`.
  `ValidationPipe` con `whitelist`, `forbidNonWhitelisted` y `transform` produce
  `422` con `errors[]`; `ParseUUIDPipe` produce `400` para UUID malformado.
- Colecciones: `{ data, meta: { page, limit, total, totalPages } }`. Recurso
  individual: documento raíz. `POST` devuelve `201` + `Location`, `DELETE` `204`.
- DTOs de respuesta explícitos: nunca se devuelve la entidad cruda.

### 3.5 Paginación

Hoy en memoria, con `page` (1-based) y `limit` (máx. 100) en query string, más
`search` y `role` como filtros. Con BD real deberá hacerse paginación en base de
datos; la spec correspondiente lo decidirá.

### 3.6 Logging

`LoggingInterceptor` + `Logger` de Nest, con `X-Request-Id` por respuesta. Los
logs no incluyen PII ni secretos (constitución §IV).

### 3.7 Nomenclatura

TypeScript en `camelCase`; archivos de código en `kebab-case` (p. ej.
`create-user.dto.ts`); carpetas de módulos en minúsculas; rutas REST en
sustantivos plurales `kebab-case`; variables de entorno en `UPPER_SNAKE_CASE`;
IDs de spec `NNN-slug` y tareas `T0xx`.

## 4. Inventario de módulos y superficie

### 4.1 `users` — CRUD de usuarios (implementado)

| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| `POST` | `/api/v1/users` | `admin` | Crea usuario, `201` + `Location` |
| `GET` | `/api/v1/users` | `admin` | Lista paginada y filtrable |
| `GET` | `/api/v1/users/:id` | `admin` | Detalle por UUID v4 |
| `PUT` | `/api/v1/users/:id` | `admin` | Reemplazo completo |
| `PATCH` | `/api/v1/users/:id` | `admin` | Actualización parcial; rechaza cuerpo vacío |
| `DELETE` | `/api/v1/users/:id` | `admin` | `204` sin cuerpo |

Detalle as-built: [`apps/api/specs/modules/users.md`](../apps/api/specs/modules/users.md).

### 4.2 `health` — salud (implementado)

`/health`, `/health/live`, `/health/ready`, fuera del prefijo de la API.

### 4.3 Módulos previstos (no implementados)

`Families`, `Funds`, `Withdrawals`, `Rates`, `Notifications`. `Approvals`
es un estado de `Withdrawals`, no un módulo. Ver
`architecture-review.md` §2.

## 5. Modelo de permisos vs. autorización real

El backend exige `admin` en `/users`. Cuando se implemente `Families`, los permisos
granulares deberán validarse en servidor, no solo ocultarse en el frontend.

## 6. Integraciones externas

Ninguna en el scaffold. Pagos y FX serán **simulados** sin proveedores externos
según `architecture-review.md`.

## 7. CI/CD y ambientes

No hay workflows ni ambientes de despliegue configurados. La verificación es
local con `npm run test:all` en `apps/api/` y `npm run test:all:api` desde la
raíz. La configuración por ambiente se hace con variables de entorno validadas
al arrancar; la estructura se documenta en los `.env.example` de cada app.

## 8. Observaciones y riesgos

- Cuentas y sesiones en memoria; ver la deuda en el módulo `auth`.
- API y web usan el puerto 3000 por defecto según el `README.md`; verificar antes
  de ejecutarlas simultáneamente.
- Reglas de dominio críticas aún por implementar: ledger inmutable, idempotencia
  con mecanismo real, dinero como entero (`amount_minor`) y transiciones de
  retiro (`DRAFT → PENDING → APPROVED → DISBURSED`, con `REJECTED`/`CANCELLED`).
- Toda spec nueva debe revisar esta sección y `architecture-review.md` §7.
