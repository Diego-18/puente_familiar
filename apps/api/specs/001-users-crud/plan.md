# Plan de implementación: Gestión de usuarios

**ID de feature**: `001-users-crud` · **Spec**: [`spec.md`](./spec.md) · **Fecha**: 2026-11-28

## Contexto técnico

- **Runtime**: Node.js ≥ 20, TypeScript 5.x (CommonJS, `strict: true`).
- **Framework**: NestJS 11 con Express 5.
- **Validación**: `class-validator` + `class-transformer` vía `ValidationPipe` global.
- **Configuración**: `@nestjs/config` + Zod (`fail-fast`).
- **Documentación**: `@nestjs/swagger`, contrato fuente de verdad en
  [`contracts/openapi.yaml`](./contracts/openapi.yaml).
- **Persistencia**: repositorio en memoria detrás del token `USER_REPOSITORY`.
- **Pruebas**: Jest (unitarias + E2E con Supertest).
- **Convenciones existentes**: ver
  [`.specify/memory/constitution.md`](../../.specify/memory/constitution.md).

## Constitution check

| Principio | Estado | Justificación |
| --- | --- | --- |
| I. SDD | ✅ | Spec, plan, tareas y contrato anteriores al código. |
| II. REST | ✅ | Plurales, versionado URI, códigos 201/204/404/409/422, paginación en query. |
| III. Contratos | ✅ | OpenAPI escrito antes que el controlador; DTOs de request/response explícitos. |
| IV. Seguridad | ✅ | Helmet, CORS configurado, Throttler, env validada, `X-Request-Id`. |
| V. Calidad | ✅ | E2E por endpoint + unitarias de service; objetivo ≥ 80 %. |

## Investigación / decisiones

Ver [`research.md`](./research.md). Resumen:

1. **Repositorio en memoria, no BD real**: evita dependencias nativas en un scaffold
   multiplataforma; el puerto `UserRepository` permite sustituirlo después.
2. **422 para errores de validación**: más preciso que 400; `400` se reserva para
   JSON malformado.
3. **Sin envelope en recursos individuales**: el documento raíz es el recurso;
   solo las colecciones llevan `{ data, meta }`.
4. **RFC 7807 centralizado**: un único filtro traduce toda `HttpException`.
5. **UUID de Node (`crypto.randomUUID`)**: sin dependencia externa.

## Modelo de datos

Ver [`data-model.md`](./data-model.md).

## Contratos

- HTTP: [`contracts/openapi.yaml`](./contracts/openapi.yaml) — **fuente de verdad**.
- Se definieron 6 operaciones: `createUser`, `listUsers`, `getUser`,
  `replaceUser`, `updateUser`, `removeUser`.

## Estructura de archivos

```
src/
├── main.ts                         # bootstrap: helmet, CORS, prefijo, pipes, Swagger
├── app.module.ts                   # módulo raíz
├── common/
│   ├── config/                     # env schema + carga validada
│   ├── filters/                    # filtro global Problem Details
│   ├── interceptors/               # logging + X-Request-Id
│   ├── middleware/                 # request-id
│   └── dto/                        # PaginationDto, PaginatedResponseDto
└── modules/
    ├── health/                     # /health, /health/live, /health/ready
    └── users/
        ├── users.module.ts
        ├── users.controller.ts
        ├── users.service.ts
        ├── users.repository.ts     # puerto + implementación en memoria
        ├── dto/
        └── __tests__/
test/
├── app.e2e-spec.ts
└── users.e2e-spec.ts
```

## Fases de implementación

1. **Contrato y datos** — `openapi.yaml`, `data-model.md`, `research.md`.
2. **Núcleo** — puerto + repositorio + servicio + pruebas unitarias (FR-001 a FR-010).
3. **HTTP** — DTOs, controlador, filtro global, E2E de los 6 endpoints.
4. **Integración** — registro en `app.module.ts`, README, `test:all`.

## Complexity tracking

| Violación | Por qué se necesita | Alternativa rechazada | Aprobada por |
| --- | --- | --- | --- |
| Persistencia en memoria en lugar de BD (principio V) | Scaffold base multiplataforma sin binarios nativos | TypeORM + SQLite (`better-sqlite3` requiere compilación) | Usuario (estructura base) |
