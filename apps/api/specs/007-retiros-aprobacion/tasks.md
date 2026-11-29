# Plan de tareas: Solicitudes de retiro, aprobación y desembolso simulado

**ID de feature**: `007-retiros-aprobacion` · **Plan**: [`plan.md`](plan.md) · **Estado**: `implemented`

> `[ ]` pendiente · `[x]` hecha · `[~]` bloqueada · `[P]` paralelo. Cada tarea lleva `Depende de:` y `Criterio de listo:`.

## Fase 1: Contrato y datos

- [x] T001 Revisar `contracts/openapi.yaml` contra `spec.md` (FR-001 a FR-009)
  - Depende de: `006/T019`, `005/T016`
  - Archivo(s): `contracts/openapi.yaml`
  - Criterio de listo: cada FR tiene una operación y sus códigos de error.
- [x] T002 Tabla `withdrawals` con `CHECK` de estados y `UNIQUE (fund_id, idempotency_key)`
  - Nota: Aplicada el 2026-11-29 en la base de `.env` (Neon) con autorización del usuario.
  - Depende de: T001
  - Archivo(s): `apps/api/prisma/schema.prisma`, `apps/api/prisma/migrations/<ts>_withdrawals/migration.sql`
  - Criterio de listo: migración aplicada en local. Cubre R5 y D4.

## Fase 2: Núcleo (pruebas primero)

- [x] T003 [P] Pruebas de solicitud y reserva: reserva de 100 USD con 300 USD; rechazo por saldo insuficiente (FR-001, FR-003; D2)
  - Depende de: —
  - Archivo(s): `apps/api/src/modules/withdrawals/__tests__/withdrawals.service.spec.ts`
  - Criterio de listo: los casos existen y fallan antes de T009.
- [x] T004 [P] Pruebas de máquina de estados: transiciones válidas e inválidas; `disbursed` solo desde `approved` (FR-007, FR-009; D4)
  - Depende de: —
  - Archivo(s): `apps/api/src/modules/withdrawals/__tests__/withdrawals.state.spec.ts`
  - Criterio de listo: los casos existen y fallan antes de T009.
- [x] T005 [P] Pruebas de aprobación: fija tasa y monto en moneda de entrega; autoaprobación rechazada; rechazo exige motivo (FR-004, FR-005; D1, D5)
  - Depende de: —
  - Archivo(s): `apps/api/src/modules/withdrawals/__tests__/withdrawals.service.spec.ts`
  - Criterio de listo: los casos existen y fallan antes de T009.
- [x] T006 [P] Pruebas de desembolso: `DEBIT` en el ledger, `simulated = true`, saldo baja (FR-006; D3)
  - Depende de: —
  - Archivo(s): `apps/api/src/modules/withdrawals/__tests__/disbursements.service.spec.ts`
  - Criterio de listo: los casos existen y fallan antes de T009.
- [x] T007 [P] Pruebas de liberación: cancelar o rechazar devuelve el disponible (FR-003, FR-007)
  - Depende de: —
  - Archivo(s): `apps/api/src/modules/withdrawals/__tests__/withdrawals.service.spec.ts`
  - Criterio de listo: los casos existen y fallan antes de T009.
- [x] T008 Puerto `withdrawals.repository.ts` y adaptador en memoria
  - Depende de: T002
  - Archivo(s): `apps/api/src/modules/withdrawals/withdrawals.repository.ts`, `in-memory-withdrawals.repository.ts`
  - Criterio de listo: pasa el typecheck.
- [x] T009 Implementar `withdrawals.service.ts`: reserva, transiciones, autoaprobación, liberación y desembolso
  - Depende de: T003 a T008, `006/T009`, `005/T008`, `004/T015`
  - Archivo(s): `apps/api/src/modules/withdrawals/withdrawals.service.ts`
  - Criterio de listo: T003 a T007 pasan. Escribe `audit_events` en cada transición (`004/T012`).

## Fase 3: Persistencia y HTTP

- [x] T010 Adaptador Prisma con bloqueo de fila del fondo al reservar (D7)
  - Nota: Verificado el 2026-11-29 contra PostgreSQL con `FUNDS_E2E_DATABASE=1` sobre `withdrawals.concurrency.e2e-spec.ts` (6 casos: todos los estados, reserva, desembolso y anulación), solo en USD para no guardar tasas sintéticas. Las unitarias del servicio corren en memoria.
  - Depende de: T009
  - Archivo(s): `apps/api/src/modules/withdrawals/prisma-withdrawals.repository.ts`
  - Criterio de listo: las pruebas del servicio pasan contra Prisma.
- [x] T011 [P] DTOs de solicitud, actualización y consulta; `Idempotency-Key` obligatoria
  - Depende de: T001
  - Archivo(s): `apps/api/src/modules/withdrawals/dto/`
  - Criterio de listo: sin cabecera, `422`; `reason` obligatorio al rechazar.
- [x] T012 Controladores de solicitudes y desembolsos
  - Depende de: T009, T011
  - Archivo(s): `withdrawals.controller.ts`, `disbursements.controller.ts`
  - Criterio de listo: coinciden con el contrato.
- [x] T013 [P] E2E de solicitudes con caso `409` (saldo insuficiente) y `403`
  - Depende de: T012
  - Archivo(s): `apps/api/test/withdrawals.e2e-spec.ts`
  - Criterio de listo: cubre FR-001, FR-003 y FR-004.
- [x] T014 [P] E2E de transiciones con caso `409` (transición inválida)
  - Depende de: T012
  - Archivo(s): `apps/api/test/withdrawals-state.e2e-spec.ts`
  - Criterio de listo: cubre FR-004 y FR-007.
- [x] T015 [P] E2E de desembolsos con caso `409` (no aprobada)
  - Depende de: T012
  - Archivo(s): `apps/api/test/disbursements.e2e-spec.ts`
  - Criterio de listo: cubre FR-006 y FR-009.
- [x] T016 Concurrencia: dos solicitudes simultáneas por el mismo saldo; solo una se acepta (NFR-001)
  - Depende de: T010, T013
  - Archivo(s): `apps/api/test/withdrawals.concurrency.e2e-spec.ts`
  - Criterio de listo: una `201` y una `409`.

## Fase 4: Cierre

- [x] T017 Registrar `WithdrawalsModule` en `AppModule`
  - Depende de: T012
  - Archivo(s): `apps/api/src/app.module.ts`
  - Criterio de listo: la aplicación arranca y responde.
- [x] T018 Paridad de Swagger con el contrato
  - Depende de: T017
  - Archivo(s): `apps/api/src/modules/withdrawals/*.controller.ts`
  - Criterio de listo: rutas y códigos coinciden con el contrato.
- [x] T019 `npm run test:all` en `apps/api` en verde
  - Nota: En verde el 2026-11-29: 205 unitarias, 210 E2E, lint y build.
  - Depende de: T013, T014, T015, T016, T018
  - Archivo(s): —
  - Criterio de listo: todas las pruebas pasan. Solo entonces `007` pasa a `implemented`.
