# Plan de tareas: Gestión de usuarios

**ID de feature**: `001-users-crud` · **Plan**: [`plan.md`](./plan.md) · **Estado**: `implemented`

> `[x]` completada · `[P]` ejecutable en paralelo. Verificación final:
> `npm run test:all` en verde.

## Fase 1: Contrato y datos

- [x] T001 [P] Escribir el contrato HTTP en [contracts/openapi.yaml](./contracts/openapi.yaml) — FR-001…FR-009
- [x] T002 [P] Documentar el modelo de datos en [data-model.md](./data-model.md) — FR-002, FR-010

## Fase 2: Núcleo

- [x] T003 Definir el puerto `UserRepository` y el token de inyección en [src/modules/users/users.repository.ts](../../src/modules/users/users.repository.ts)
- [x] T004 Implementar `InMemoryUserRepository` (email normalizado, orden determinista) en [src/modules/users/users.repository.ts](../../src/modules/users/users.repository.ts) — FR-002, FR-003
- [x] T005 [P] Escribir pruebas unitarias de `UsersService` (FR-001…FR-010) en [src/modules/users/__tests__/users.service.spec.ts](../../src/modules/users/__tests__/users.service.spec.ts)
- [x] T006 Implementar `UsersService` (conflictos, 404, fechas, paginación) en [src/modules/users/users.service.ts](../../src/modules/users/users.service.ts) — FR-001, FR-002, FR-004…FR-010

## Fase 3: HTTP

- [x] T007 [P] DTOs de request con validación estricta en [src/modules/users/dto/](../../src/modules/users/dto/) — FR-008
- [x] T008 [P] DTOs de respuesta (`UserResponseDto`, `UserListResponseDto`) en [src/modules/users/dto/](../../src/modules/users/dto/) — FR-003
- [x] T009 Implementar `UsersController` con los 6 endpoints, `Location` y códigos exactos en [src/modules/users/users.controller.ts](../../src/modules/users/users.controller.ts) — FR-001…FR-007
- [x] T010 Filtro global de Problem Details y middleware de `X-Request-Id` en [src/common/](../../src/common/) — FR-009, NFR-001
- [x] T011 Pruebas E2E de los 6 endpoints (éxito + error) en [test/users.e2e-spec.ts](../../test/users.e2e-spec.ts) — SC-001, SC-002

## Fase 4: Integración y cierre

- [x] T012 Registrar `UsersModule`, `HealthModule` y configuración en [src/app.module.ts](../../src/app.module.ts) y [src/main.ts](../../src/main.ts)
- [x] T013 Bootstrap: helmet, CORS, throttler, ValidationPipe, Swagger, shutdown hooks en [src/main.ts](../../src/main.ts) — NFR-001
- [x] T014 Actualizar [README.md](../../README.md) y [quickstart.md](./quickstart.md)
- [x] T015 Ejecutar `npm run test:all` en verde — SC-003
- [x] T016 Checklist completada en [checklists/requirements.md](./checklists/requirements.md) — SC-004
