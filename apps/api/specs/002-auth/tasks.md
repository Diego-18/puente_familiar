# Plan de tareas: Registro e inicio de sesión

**ID de feature**: `002-auth` · **Plan**: [`plan.md`](./plan.md) · **Estado**: `in-progress`

- [x] T001 Contrato en `contracts/openapi.yaml` — FR-001…FR-010 · Depende de: — · Listo: endpoints y errores
- [x] T002 Modelo en `data-model.md` — NFR-001, NFR-002 · Depende de: — · Listo: entidades descritas
- [x] T003 Pruebas unitarias en `src/modules/auth/__tests__/` — FR-001…FR-006, NFR-001, NFR-002 · Depende de: T001 · Listo: fallan antes del código
- [x] T004 Pruebas E2E en `test/auth.e2e-spec.ts` y adaptación de `test/users.e2e-spec.ts` — FR-001…FR-010 · Depende de: T001 · Listo: fallan antes del código
- [~] T005 Configuración en `src/common/config/env.schema.ts` y `.env.example` — FR-009 · Depende de: T004 · Listo: arranque valida las variables
  - Bloqueada: el esquema está hecho; una regla de permisos impide al agente leer `.env.example`. Faltan `SESSION_TTL_SECONDS`, `ADMIN_EMAIL` y `ADMIN_PASSWORD`.
- [x] T006 Hash y repositorios en `src/modules/auth/` — NFR-001, NFR-002 · Depende de: T003 · Listo: typecheck
- [x] T007 `AuthService` — FR-001…FR-006 · Depende de: T006 · Listo: unitarias en verde
- [x] T008 DTOs, controladores y administrador inicial — FR-001, FR-004, FR-006, FR-009, FR-010 · Depende de: T007 · Listo: typecheck
- [x] T009 Guards, decoradores y registro del módulo; proteger `/users` — FR-007, FR-008 · Depende de: T008 · Listo: E2E en verde
- [x] T010 Documentación (contrato `001`, as-built, README, arquitectura) · Depende de: T009 · Listo: coincide con el código
- [x] T011 `npm run test:all` — SC-001, SC-002 · Depende de: T010 · Listo: verde
