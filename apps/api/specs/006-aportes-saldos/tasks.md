# Plan de tareas: Aportes y saldos del fondo

**ID de feature**: `006-aportes-saldos` · **Plan**: [`plan.md`](plan.md) · **Estado**: `implemented`

> `[ ]` pendiente · `[x]` hecha · `[~]` bloqueada · `[P]` paralelo. Cada tarea lleva `Depende de:` y `Criterio de listo:`.

## Fase 1: Contrato y datos

- [x] T001 Revisar `contracts/openapi.yaml` contra `spec.md` (FR-001 a FR-006)
  - Depende de: `004/T014`, `005/T016`
  - Archivo(s): `contracts/openapi.yaml`
  - Criterio de listo: las operaciones de aportes, anulaciones y saldos cubren FR-001 a FR-006.
- [x] T002 Tabla `ledger_entries` con `CHECK`, únicos `(fund_id, idempotency_key)` y `(reference_type, reference_id, direction)`
  - Nota: Aplicada el 2026-11-29 en la base de `.env` (Neon) con autorización del usuario.
  - Depende de: T001
  - Archivo(s): `apps/api/prisma/schema.prisma`, `apps/api/prisma/migrations/<ts>_ledger_entries/migration.sql`
  - Criterio de listo: migración aplicada en local; sin `UPDATE` ni `DELETE` en el puerto. Cubre R2 y R5.

## Fase 2: Núcleo (pruebas primero)

- [x] T003 [P] Pruebas de aporte: alta en USD, alta en EUR con tasa de la fecha, monto no positivo rechazado (FR-001, FR-002; D3)
  - Depende de: —
  - Archivo(s): `apps/api/src/modules/contributions/__tests__/contributions.service.spec.ts`
  - Criterio de listo: los casos existen y fallan antes de T009.
- [x] T004 [P] Pruebas de idempotencia: misma clave y mismo cuerpo devuelve el original; misma clave y otro cuerpo `409` (D4)
  - Depende de: —
  - Archivo(s): `apps/api/src/modules/contributions/__tests__/contributions.service.spec.ts`
  - Criterio de listo: los casos existen y fallan antes de T009.
- [x] T005 [P] Pruebas de saldos: contable en USD, referencia con `estimated: true`, saldo sin tasa devuelve `503` (FR-003, FR-004)
  - Depende de: —
  - Archivo(s): `apps/api/src/modules/contributions/__tests__/balances.service.spec.ts`
  - Criterio de listo: los casos existen y fallan antes de T009.
- [x] T006 [P] Pruebas de anulación: contraentrada `DEBIT`, aporte original sin cambios, segunda anulación rechazada (FR-005; D5)
  - Depende de: —
  - Archivo(s): `apps/api/src/modules/contributions/__tests__/contributions.service.spec.ts`
  - Criterio de listo: los casos existen y fallan antes de T009.
- [x] T007 [P] Pruebas de visibilidad: el integrante ve los suyos; con permiso ve los de todos (FR-006; D7)
  - Depende de: —
  - Archivo(s): `apps/api/src/modules/contributions/__tests__/contributions.service.spec.ts`
  - Criterio de listo: los casos existen y fallan antes de T009.
- [x] T008 Puerto `ledger.repository.ts` y adaptador en memoria
  - Depende de: T002
  - Archivo(s): `apps/api/src/modules/contributions/ledger.repository.ts`, `in-memory-ledger.repository.ts`
  - Criterio de listo: pasa el typecheck; sin operaciones de actualización ni borrado.
- [x] T009 Implementar `contributions.service.ts`: alta, idempotencia, anulación, saldos y visibilidad
  - Depende de: T003 a T008, `005/T008`, `004/T013`
  - Archivo(s): `apps/api/src/modules/contributions/contributions.service.ts`
  - Criterio de listo: T003 a T007 pasan. Escribe `audit_events` en la misma transacción (`004/T012`).

## Fase 3: Persistencia y HTTP

- [x] T010 Adaptador Prisma `prisma-ledger.repository.ts` con bloqueo de fila del fondo para anulaciones
  - Nota: Verificado contra PostgreSQL con `FUNDS_E2E_DATABASE=1` sobre `reversals.concurrency.e2e-spec.ts` (4/4); las unitarias del servicio corren en memoria.
  - Depende de: T009
  - Archivo(s): `apps/api/src/modules/contributions/prisma-ledger.repository.ts`
  - Criterio de listo: las pruebas del servicio pasan contra Prisma.
- [x] T011 [P] DTOs de alta, anulación y consulta; `Idempotency-Key` obligatoria
  - Depende de: T001
  - Archivo(s): `apps/api/src/modules/contributions/dto/`
  - Criterio de listo: sin cabecera, `422`; campos extra rechazados.
- [x] T012 Controladores de aportes, anulaciones y saldos
  - Depende de: T009, T011
  - Archivo(s): `contributions.controller.ts`, `reversals.controller.ts`, `balances.controller.ts`
  - Criterio de listo: coinciden con el contrato.
- [x] T013 [P] E2E de aportes con caso `422` (cabecera ausente) y `403` (sin permiso)
  - Depende de: T012
  - Archivo(s): `apps/api/test/contributions.e2e-spec.ts`
  - Criterio de listo: cubre FR-001, FR-002 y R5.
- [x] T014 [P] E2E de anulaciones con caso `409`
  - Depende de: T012
  - Archivo(s): `apps/api/test/reversals.e2e-spec.ts`
  - Criterio de listo: cubre FR-005.
- [x] T015 [P] E2E de saldos con caso `503`
  - Depende de: T012
  - Archivo(s): `apps/api/test/balances.e2e-spec.ts`
  - Criterio de listo: cubre FR-003 y FR-004.
- [x] T016 Concurrencia: dos anulaciones simultáneas del mismo aporte; solo una se registra (R2)
  - Nota: En verde en memoria y en PostgreSQL.
  - Depende de: T010, T014
  - Archivo(s): `apps/api/test/reversals.concurrency.e2e-spec.ts`
  - Criterio de listo: una respuesta `201` y otra `409`.

## Fase 4: Cierre

- [x] T017 Registrar `ContributionsModule` en `AppModule`
  - Depende de: T012
  - Archivo(s): `apps/api/src/app.module.ts`
  - Criterio de listo: la aplicación arranca y responde.
- [x] T018 Paridad de Swagger con el contrato
  - Depende de: T017
  - Archivo(s): `apps/api/src/modules/contributions/*.controller.ts`
  - Criterio de listo: rutas y códigos coinciden con `contracts/openapi.yaml`.
- [x] T019 `npm run test:all` en `apps/api` en verde
  - Nota: `test:all` en verde.
  - Depende de: T013, T014, T015, T016, T018
  - Archivo(s): —
  - Criterio de listo: todas las pruebas pasan. Solo entonces `006` pasa a `implemented`.
