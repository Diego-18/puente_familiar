# Plan de tareas: Historial de movimientos y notificaciones

**ID de feature**: `008-historial-notificaciones` · **Plan**: [`plan.md`](plan.md) · **Estado**: `implemented`

> `[ ]` pendiente · `[x]` hecha · `[~]` bloqueada · `[P]` paralelo. Cada tarea lleva `Depende de:` y `Criterio de listo:`.

## Fase 1: Contrato y datos

- [x] T001 Revisar `contracts/openapi.yaml` contra `spec.md` (FR-001 a FR-007)
  - Depende de: `007/T019`
  - Archivo(s): `contracts/openapi.yaml`
  - Criterio de listo: historial, avisos, contador y marcado de leído cubren FR-001 a FR-007.
- [x] T002 Tabla `notifications` con índice `(recipient_user_id, read_at, created_at DESC)`
  - Depende de: T001
  - Archivo(s): `apps/api/prisma/schema.prisma`, `apps/api/prisma/migrations/<ts>_notifications/migration.sql`
  - Criterio de listo: migración aplicada en local.
  - Hecho: migración aplicada el 2026-11-29 con autorización del usuario.

## Fase 2: Núcleo (pruebas primero)

- [x] T003 [P] Pruebas del historial: orden por fecha, mezcla de `audit_events` y `ledger_entries`, mapeo de tipos (FR-001, FR-002; D1, D5)
  - Depende de: —
  - Archivo(s): `apps/api/src/modules/ledger/__tests__/movements.service.spec.ts`
  - Criterio de listo: los casos existen y fallan antes de T006.
- [x] T004 [P] Pruebas de permisos del historial: el integrante ve los suyos; con permiso ve todos; sin membresía `404` (FR-005; D4)
  - Depende de: —
  - Archivo(s): `apps/api/src/modules/ledger/__tests__/movements.service.spec.ts`
  - Criterio de listo: los casos existen y fallan antes de T006.
- [x] T005 [P] Pruebas de avisos: creación, un fallo al avisar no revierte la operación, marcado de leído, contador (FR-006, FR-007; D3)
  - Depende de: —
  - Archivo(s): `apps/api/src/modules/notifications/__tests__/notifications.service.spec.ts`
  - Criterio de listo: los casos existen y fallan antes de T008.
- [x] T006 Implementar `movements.service.ts` y su puerto de solo lectura (sin métodos de escritura)
  - Depende de: T003, T004
  - Archivo(s): `apps/api/src/modules/ledger/movements.service.ts`, `movements.repository.ts`
  - Criterio de listo: T003 y T004 pasan; el puerto no expone escritura (D2).
- [x] T007 Puerto y adaptador en memoria de avisos
  - Depende de: T002
  - Archivo(s): `apps/api/src/modules/notifications/notifications.repository.ts`, `in-memory-notifications.repository.ts`
  - Criterio de listo: pasa el typecheck.
- [x] T008 Implementar `notifications.service.ts` con `notify()` que captura errores (D3)
  - Depende de: T005, T007
  - Archivo(s): `apps/api/src/modules/notifications/notifications.service.ts`
  - Criterio de listo: T005 pasa.

## Fase 3: Persistencia y HTTP

- [x] T009 Adaptadores Prisma: `prisma-movements.repository.ts` y `prisma-notifications.repository.ts`
  - Depende de: T006, T008
  - Archivo(s): `apps/api/src/modules/ledger/prisma-movements.repository.ts`, `apps/api/src/modules/notifications/prisma-notifications.repository.ts`
  - Criterio de listo: las pruebas de servicio pasan contra Prisma.
  - Hecho: E2E de historial y avisos contra PostgreSQL (`FUNDS_E2E_DATABASE=1`) en verde.
- [x] T010 [P] DTOs de filtros (`type`, `from`, `to`, `unreadOnly`) y de respuesta
  - Depende de: T001
  - Archivo(s): `apps/api/src/modules/ledger/dto/`, `apps/api/src/modules/notifications/dto/`
  - Criterio de listo: filtros inválidos devuelven `422`.
- [x] T011 Controladores: `movements.controller.ts` y `notifications.controller.ts`
  - Depende de: T006, T008, T010
  - Archivo(s): los dos controladores
  - Criterio de listo: coinciden con el contrato.
- [x] T012 [P] E2E de historial con casos `404` y `422`
  - Depende de: T011
  - Archivo(s): `apps/api/test/movements.e2e-spec.ts`
  - Criterio de listo: cubre FR-001, FR-004 y FR-005.
- [x] T013 [P] E2E de avisos con casos `404` y `422`
  - Depende de: T011
  - Archivo(s): `apps/api/test/notifications.e2e-spec.ts`
  - Criterio de listo: cubre FR-006 y FR-007.
- [x] T014 Integración: `004`, `006` y `007` llaman a `notify()` después de confirmar
  - Depende de: T008, `004/T013`, `006/T009`, `007/T009`
  - Archivo(s): `apps/api/src/modules/funds/funds.service.ts`, `apps/api/src/modules/contributions/contributions.service.ts`, `apps/api/src/modules/withdrawals/withdrawals.service.ts`
  - Criterio de listo: cada transición que genera aviso lo crea; prueba de que un fallo del aviso no revierte la operación.
  - Nota: `contributions.service.ts` no cambia porque FR-006 no genera avisos por aportes (plan, D8).

## Fase 4: Cierre

- [x] T015 Registrar `LedgerModule` y `NotificationsModule` en `AppModule`
  - Depende de: T011
  - Archivo(s): `apps/api/src/app.module.ts`
  - Criterio de listo: la aplicación arranca y responde.
- [x] T016 Paridad de Swagger con el contrato
  - Depende de: T015
  - Archivo(s): los controladores de `ledger` y `notifications`
  - Criterio de listo: rutas y códigos coinciden con el contrato.
- [x] T017 `npm run test:all` en `apps/api` en verde
  - Depende de: T012, T013, T014, T016
  - Archivo(s): —
  - Criterio de listo: todas las pruebas pasan. Solo entonces `008` pasa a `implemented`.
