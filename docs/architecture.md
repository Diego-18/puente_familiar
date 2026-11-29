# Arquitectura

Foto del sistema a nivel global: stack, convenciones, módulos y riesgos
transversales. Las decisiones y guardrails de negocio están en
[`architecture-review.md`](architecture-review.md); la organización de carpetas
en [`project-structure.md`](project-structure.md); las reglas no negociables en
[`.specify/memory/constitution.md`](../.specify/memory/constitution.md).

**Versión del documento**: 0.3.0 · **Fecha**: 2026-11-29 · **Repo**: `puente_familiar`

## 1. Resumen ejecutivo

El monorepo contiene una API REST (NestJS 11) y un frontend Nuxt 4 para fondos
familiares: cuentas, fondos y roles, tasas de cambio, aportes, retiros con
aprobación, historial y avisos. El dinero es simulado. Está desplegado (web en
Netlify, API en Render, PostgreSQL en Neon).

## 2. Stack tecnológico

| Capa | Tecnología |
|---|---|
| API | NestJS 11 + Express 5, Node 22.22.3+, 24.15+ o 26+, TypeScript 5 (`strict`, CommonJS) |
| Web | Nuxt 4 + Vue 3 + Pinia, con un servidor intermediario hacia la API |
| Validación | `class-validator` + `class-transformer` vía `ValidationPipe` global |
| Configuración | `@nestjs/config` + Zod (`fail-fast`) |
| Documentación API | `@nestjs/swagger`; contrato fuente de verdad en OpenAPI por feature |
| Persistencia | PostgreSQL (Neon) con Prisma 7 detrás de los puertos de repositorio; en memoria sin `DATABASE_URL` fuera de producción |
| Seguridad HTTP | `helmet`, CORS configurable, `@nestjs/throttler`, límite de body |
| Observabilidad | Interceptor de logs, `X-Request-Id`, Problem Details RFC 7807 |
| Testing | API: Jest + Supertest (`npm run test:all`). Web: Vitest y `vue-tsc` |
| Dependencias | Proyectos npm independientes por app (`apps/api`, `apps/web`): cada uno con su `package-lock.json` y `node_modules`; sin workspaces ni instalación en la raíz |

## 3. Arquitectura

### 3.1 Estructura de módulos / carpetas

`apps/api/src/main.ts` es el bootstrap y delega el pipeline en
`common/setup.ts::configureApp`; los E2E llaman a esa misma función, de modo que
prueban exactamente lo que se despliega. `AppModule` registra los módulos y los
proveedores globales (filtro, interceptor y guards de límite, sesión y rol).

Un módulo = carpeta con controlador, servicio, repositorio (puerto), DTOs y
pruebas. El controlador nunca accede al almacenamiento directamente. Los
cross-cutting concerns viven en `common/` (`config`, `filters`, `interceptors`,
`middleware`, `dto`, `utils`), no dentro de los métodos de negocio.

### 3.2 Autenticación y autorización

Sesiones con token Bearer y roles globales `admin`/`member`, con denegación por
defecto ([`auth.md`](../apps/api/specs/modules/auth.md)). Cada fondo tiene roles y
permisos propios, y aprobar es distinto de desembolsar
([reglas de negocio](business-rules.md)).

### 3.3 Base de datos

Cada repositorio se inyecta mediante un token (por ejemplo `USER_REPOSITORY`). Con
`DATABASE_URL` se usa el adaptador Prisma; sin ella, el de memoria (en producción
la variable es obligatoria). La aplicación usa la conexión con pool
(`DATABASE_URL`) y la CLI la directa (`DIRECT_URL`); `npm run db:deploy` aplica las
migraciones de `apps/api/prisma/migrations`, única fuente. El seed de la demo
(`apps/api/src/seed`) es repetible. Detalle en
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

`page` (desde 1) y `limit` (máx. 100) en query string, con `meta` en la respuesta.
Con PostgreSQL la paginación se resuelve en la base.

### 3.6 Logging

`LoggingInterceptor` + `Logger` de Nest, con `X-Request-Id` por respuesta. Los
logs no incluyen PII ni secretos (constitución §IV).

### 3.7 Nomenclatura

TypeScript en `camelCase`; archivos de código en `kebab-case` (p. ej.
`create-user.dto.ts`); carpetas de módulos en minúsculas; rutas REST en
sustantivos plurales `kebab-case`; variables de entorno en `UPPER_SNAKE_CASE`;
IDs de spec `NNN-slug` y tareas `T0xx`.

## 4. Inventario de módulos

| Módulo | Responsabilidad |
|---|---|
| `auth` | Registro, sesiones, roles, perfil y contraseña |
| `users` | Administración de usuarios y documento de identidad |
| `funds` | Fondos, integrantes, permisos e invitaciones |
| `exchange-rates` | Tasas de referencia y conversiones |
| `contributions` | Libro mayor, aportes, anulaciones y saldos |
| `withdrawals` | Solicitudes, aprobación y desembolso simulado |
| `ledger` | Historial de movimientos |
| `notifications` | Avisos dentro de la aplicación |
| `health` | Sondas fuera del prefijo de la API |

Rutas: [`api.md`](api.md). Reglas: [`business-rules.md`](business-rules.md).

## 5. Modelo de permisos

El servidor valida el rol global y los permisos por fondo; la web solo los refleja.

## 6. Integraciones externas

Solo la fuente pública de tasas [open.er-api.com](https://open.er-api.com). Los pagos
son **simulados**.

## 7. CI/CD y ambientes

No hay CI: la verificación es local. Cada push a `master` despliega en Netlify y
Render ([despliegue](deployment.md)). La configuración por ambiente usa variables
de entorno validadas al arrancar.

## 8. Observaciones y riesgos

- Sin CI, un cambio con pruebas rotas puede llegar a producción.
- El límite de intentos puede compartirse entre usuarios: la API ve las peticiones
  de la web y no hay `trust proxy`.
- Swagger es público.
- La API gratuita se duerme tras 15 minutos sin tráfico.
- Los formatos de documento por país requieren confirmación oficial.
- Toda spec nueva debe revisar esta sección y `architecture-review.md`.
