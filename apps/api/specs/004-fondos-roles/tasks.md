# Plan de tareas: Fondos familiares, integrantes y roles

**ID de feature**: `004-fondos-roles` · **Plan**: [`plan.md`](plan.md) · **Estado**: `implemented`

> Convención: `[ ]` pendiente · `[P]` puede ejecutarse en paralelo. Cada tarea lleva `Depende de:` y `Criterio de listo:`. Los IDs son estables.

## Fase 0: Prerrequisito

- [x] T001 Verificar que `009-documento-identidad-registro` está implementada (`users` tiene país, tipo y número con unicidad)
  - Depende de: —
  - Archivo(s): `apps/api/specs/009-documento-identidad-registro/spec.md`, `apps/api/prisma/schema.prisma`
  - Criterio de listo: `009` figura como `implemented` en su spec e índice. Cubre FR-010.

## Fase 1: Contrato y datos

- [x] T002 [P] Revisar `contracts/openapi.yaml` contra `spec.md`: cada FR tiene al menos una operación y cada operación tiene sus códigos de error
  - Depende de: T001
  - Archivo(s): `contracts/openapi.yaml`
  - Criterio de listo: las 10 operaciones cubren FR-001 a FR-011 sin huecos.
- [x] T003 [P] Modelo Prisma de `Fund`, `FundMember`, `FundInvitation` y `AuditEvent` según `data-model.md`
  - Depende de: T001
  - Archivo(s): `apps/api/prisma/schema.prisma`
  - Criterio de listo: `npx prisma validate` pasa. Cubre FR-001, FR-002, FR-004, FR-005, FR-010.
- [x] T004 Migración SQL con las tablas y el índice único parcial `WHERE status = 'pending'`
  - Depende de: T003
  - Archivo(s): `apps/api/prisma/migrations/<timestamp>_funds_roles/migration.sql`
  - Criterio de listo: la migración se aplica en la base local y el índice parcial existe. Cubre FR-003.
  - Resultado: aplicada en la base Neon configurada, por decisión del usuario (2026-11-28; Docker no disponible).
- [x] T005 [P] Utilidades `normalizeDocument` y `maskDocument` en `common`, con pruebas unitarias
  - Depende de: —
  - Archivo(s): `apps/api/src/common/utils/normalize-document.ts`, `apps/api/src/common/utils/mask-document.ts`, sus `*.spec.ts`
  - Criterio de listo: la normalización quita espacios, puntos y guiones y pasa a mayúsculas; el enmascarado deja solo los últimos cuatro caracteres. Cubre FR-011.
  - Resultado: se reutilizan `common/documents/normalize-document.ts` y `common/utils/mask-document.ts` de `009`, con sus pruebas; no se duplican.

## Fase 2: Núcleo (pruebas primero)

- [x] T006 Definir los puertos `FUND_REPOSITORY`, `MEMBER_REPOSITORY`, `INVITATION_REPOSITORY` y `AUDIT_REPOSITORY`
  - Depende de: T003
  - Archivo(s): `apps/api/src/modules/funds/funds.repository.ts`
  - Criterio de listo: los puertos compilan y no contienen lógica de negocio.
  - Resultado: los cuatro puertos se exponen bajo un único token `FUND_STORE`, que aporta la transacción compartida.
- [x] T007 [P] Adaptador en memoria de los puertos
  - Depende de: T006
  - Archivo(s): `apps/api/src/modules/funds/in-memory-funds.repository.ts`
  - Criterio de listo: implementa todos los puertos y pasa el typecheck.
- [x] T008 [P] Pruebas del servicio: crear fondo (FR-001, FR-002)
  - Depende de: T006
  - Archivo(s): `apps/api/src/modules/funds/__tests__/funds.service.spec.ts`
  - Criterio de listo: los casos existen y fallan antes de implementar T013.
- [x] T009 [P] Pruebas del servicio: invitaciones, aceptación, rechazo, cancelación y vencimiento (FR-003, FR-004)
  - Depende de: T006
  - Archivo(s): `apps/api/src/modules/funds/__tests__/funds.service.spec.ts`
  - Criterio de listo: los casos existen y fallan antes de implementar T014.
- [x] T010 [P] Pruebas del servicio: roles, permisos y administrador único (FR-005, FR-006, FR-009)
  - Depende de: T006
  - Archivo(s): `apps/api/src/modules/funds/__tests__/funds.service.spec.ts`
  - Criterio de listo: los casos existen y fallan antes de implementar T015.
- [x] T011 [P] Pruebas del servicio: visibilidad y listado de integrantes (FR-007, FR-008)
  - Depende de: T006
  - Archivo(s): `apps/api/src/modules/funds/__tests__/funds.service.spec.ts`
  - Criterio de listo: los casos existen y fallan antes de implementar T013 y T015.
- [x] T012 Auditoría (`audit_events`) en la misma transacción de cada cambio (NFR-002)
  - Depende de: T007
  - Archivo(s): `apps/api/src/modules/funds/funds.service.ts`
  - Criterio de listo: cada mutación produce exactamente un evento; cubierto por pruebas.
- [x] T013 Implementar `funds.service.ts`: crear, leer y listar fondos (FR-001, FR-002, FR-008)
  - Depende de: T008, T012
  - Archivo(s): `apps/api/src/modules/funds/funds.service.ts`
  - Criterio de listo: T008 y las pruebas de visibilidad pasan.
- [x] T014 Implementar invitaciones: crear, responder, cancelar y vencer (FR-003, FR-004)
  - Depende de: T009, T013
  - Archivo(s): `apps/api/src/modules/funds/funds.service.ts`
  - Criterio de listo: T009 pasa; la aceptación exige documento coincidente y cuenta con documento (FR-004, D9).
- [x] T015 Implementar roles, permisos y retiro de integrantes con `SELECT … FOR UPDATE` sobre el fondo (FR-005, FR-006, FR-009)
  - Depende de: T010, T013
  - Archivo(s): `apps/api/src/modules/funds/funds.service.ts`
  - Criterio de listo: T010 pasa; quitar el último administrador devuelve conflicto.
- [x] T016 Verificar el núcleo: `npm run test:cov` en `apps/api`, con cobertura ≥ 80 % en `funds.service.ts`
  - Depende de: T012, T013, T014, T015
  - Archivo(s): —
  - Criterio de listo: pruebas en verde y cobertura del servicio ≥ 80 %.
  - Resultado: `funds.service.ts` con 94 % de líneas.

## Fase 3: Persistencia Prisma

- [x] T017 Adaptador Prisma `prisma-funds.repository.ts` con transacciones
  - Depende de: T004, T016
  - Archivo(s): `apps/api/src/modules/funds/prisma-funds.repository.ts`
  - Criterio de listo: pasa las mismas pruebas que el adaptador en memoria.
  - Resultado: E2E de integrantes, privacidad y concurrencia en verde contra PostgreSQL (`FUNDS_E2E_DATABASE=1`, 25 casos). Las pruebas unitarias del servicio y las E2E que usan el administrador inicial solo corren en memoria.
- [x] T018 Pruebas de concurrencia E2E: dos desactivaciones simultáneas del último administrador y dos invitaciones pendientes al mismo documento (FR-003, FR-006)
  - Depende de: T017
  - Archivo(s): `apps/api/src/modules/funds/__tests__/funds.concurrency.e2e-spec.ts`
  - Criterio de listo: en ambos casos solo una operación tiene éxito y el fondo conserva un administrador.
  - Resultado: en `apps/api/test/funds-concurrency.e2e-spec.ts`; verde en memoria y en PostgreSQL.

## Fase 4: HTTP

- [x] T019 [P] DTOs de request con `class-validator`; los mensajes de error no repiten el documento (FR-003, FR-011)
  - Depende de: T005
  - Archivo(s): `apps/api/src/modules/funds/dto/`
  - Criterio de listo: `whitelist` y `forbidNonWhitelisted` activos; el número no aparece en `errors[]`.
- [x] T020 [P] DTOs de respuesta explícitos: fondo, integrante con documento enmascarado, invitación (FR-007, FR-011)
  - Depende de: T005
  - Archivo(s): `apps/api/src/modules/funds/dto/`
  - Criterio de listo: ninguna respuesta expone la entidad cruda ni el número completo.
- [x] T021 Controlador `funds.controller.ts`: `GET /funds`, `POST /funds`, `GET /funds/{fundId}` (FR-001, FR-008)
  - Depende de: T014, T015, T019, T020
  - Archivo(s): `apps/api/src/modules/funds/funds.controller.ts`
  - Criterio de listo: coincide con el contrato; `201` con `Location` en el alta.
- [x] T022 Controlador `members.controller.ts`: listar, cambiar y retirar integrantes (FR-005, FR-006, FR-007, FR-009)
  - Depende de: T015, T020
  - Archivo(s): `apps/api/src/modules/funds/members.controller.ts`
  - Criterio de listo: coincide con el contrato; `204` al retirar.
- [x] T023 Controlador `invitations.controller.ts`: invitar, listar, responder y cancelar (FR-003, FR-004)
  - Depende de: T014, T019, T020
  - Archivo(s): `apps/api/src/modules/funds/invitations.controller.ts`
  - Criterio de listo: coincide con el contrato.
- [x] T024 [P] E2E de las operaciones de fondos, con un caso de error por operación
  - Depende de: T021
  - Archivo(s): `apps/api/src/modules/funds/__tests__/funds.e2e-spec.ts`
  - Criterio de listo: 3 operaciones cubiertas, con caso de `401`, `404` o `422`.
  - Resultado: las E2E viven en `apps/api/test/`, como las existentes.
- [x] T025 [P] E2E de las operaciones de integrantes, con un caso de error por operación
  - Depende de: T022
  - Archivo(s): `apps/api/src/modules/funds/__tests__/members.e2e-spec.ts`
  - Criterio de listo: 3 operaciones cubiertas, con caso de `403`, `404` o `409`.
- [x] T026 [P] E2E de las operaciones de invitaciones, con un caso de error por operación
  - Depende de: T023
  - Archivo(s): `apps/api/src/modules/funds/__tests__/invitations.e2e-spec.ts`
  - Criterio de listo: 4 operaciones cubiertas, con caso de `403`, `404` o `409`.
- [x] T027 E2E de privacidad: el número completo no aparece en ningún cuerpo de respuesta ni de error (FR-011, R1)
  - Depende de: T024, T025, T026
  - Archivo(s): `apps/api/src/modules/funds/__tests__/funds.privacy.e2e-spec.ts`
  - Criterio de listo: la prueba recorre todas las respuestas y no encuentra el número.

## Fase 5: Integración y cierre

- [x] T028 Registrar `FundsModule` en `AppModule`
  - Depende de: T021, T022, T023
  - Archivo(s): `apps/api/src/app.module.ts`
  - Criterio de listo: la aplicación arranca y responde en `/api/v1/funds`.
- [x] T029 Paridad de Swagger con `contracts/openapi.yaml` (constitución §III)
  - Depende de: T028
  - Archivo(s): `apps/api/src/modules/funds/*.controller.ts`
  - Criterio de listo: rutas, códigos y esquemas coinciden con el contrato.
  - Resultado: 10 operaciones del contrato y 10 en Swagger, con los mismos códigos.
- [x] T030 Seed reproducible de la demo: Carlos, María y Andrea con documentos de prueba y un fondo con invitaciones pendientes
  - Depende de: T028
  - Archivo(s): seeder existente de `apps/api`
  - Criterio de listo: el seed es idempotente; los documentos son sintéticos.
  - Resultado: `npm run db:seed:demo` (requiere `DEMO_PASSWORD`). Idempotencia probada en memoria; no se ejecutó contra Neon. Pendiente: declarar `DEMO_PASSWORD` en `.env.example`.
- [x] T031 Verificar SC-001 a SC-003 de la spec en la demo
  - Depende de: T030
  - Archivo(s): —
  - Criterio de listo: SC-001 (alta e invitación en menos de cinco pasos), SC-002 (sin acceso ajeno) y SC-003 (siempre un administrador) comprobados.
  - Resultado: comprobados por API en `apps/api/test/demo-seed.e2e-spec.ts`. SC-001 desde la interfaz queda para `002-fondos-ui` (web).
- [x] T033 Adaptador real de `DocumentUsagePort` (D7 de `009`): devuelve `true` si el documento es membresía activa o invitación pendiente
  - Depende de: T014, T016
  - Archivo(s): `apps/api/src/modules/funds/document-usage.adapter.ts`
  - Criterio de listo: `009` FR-007 bloquea la corrección del documento en uso. Prueba en `funds.service.spec.ts`.
- [x] T032 Verificación final: `npm run test:all` en `apps/api` en verde
  - Depende de: T027, T029, T031
  - Archivo(s): —
  - Criterio de listo: typecheck, lint, unitarias, E2E y build pasan. Solo entonces `004` pasa a `implemented`.
