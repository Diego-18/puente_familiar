# Plan de tareas: Documento de identidad en el registro

**ID de feature**: `009-documento-identidad-registro` · **Plan**: [`plan.md`](plan.md) · **Estado**: `implemented`

> `[ ]` pendiente · `[P]` paralelo. Cada tarea lleva `Depende de:` y `Criterio de listo:`.

## Fase 1: Contrato y datos

- [x] T001 Revisar `contracts/openapi.yaml` contra `spec.md`: FR-001 a FR-011 cubiertos por operación
  - Depende de: —
  - Archivo(s): `contracts/openapi.yaml`
  - Criterio de listo: `POST /registrations` y `PUT /users/{userId}/document` cubren todos los códigos de error de FR-005 y FR-007.
- [x] T002 Columnas `country`, `document_type`, `document_number` en `User`, con `CHECK` todo-o-nada
  - Depende de: T001
  - Archivo(s): `apps/api/prisma/schema.prisma`
  - Criterio de listo: `npx prisma validate` pasa. Cubre FR-010 y D8.
- [x] T003 Migración con índice único `(country, document_type, document_number)`
  - Depende de: T002
  - Archivo(s): `apps/api/prisma/migrations/<ts>_user_document/migration.sql`
  - Criterio de listo: la migración se aplica en local; el índice existe. Cubre FR-004.
  - Resultado: aplicada en la base Neon configurada, por decisión del usuario (2026-11-28; Docker no disponible). Índice y `CHECK` confirmados en el catálogo.

## Fase 2: Núcleo (pruebas primero)

- [x] T004 [P] Catálogo de tipos por país (D1)
  - Depende de: —
  - Archivo(s): `apps/api/src/common/documents/document-catalog.ts`
  - Criterio de listo: el catálogo rechaza combinaciones no admitidas. Cubre FR-002.
- [x] T005 [P] Normalización (D3) y enmascarado de documento
  - Depende de: —
  - Archivo(s): `apps/api/src/common/documents/normalize-document.ts`, `apps/api/src/common/utils/mask-document.ts`, sus `*.spec.ts`
  - Criterio de listo: "12.345-678 " pasa a "12345678"; el enmascarado deja 4 caracteres. Cubre FR-003, FR-008.
- [x] T006 [P] Validación de formato por tipo (D2)
  - Depende de: T004
  - Archivo(s): `apps/api/src/common/documents/document-format.ts`, sus pruebas
  - Criterio de listo: CURP de 18 caracteres y CPF de 11 dígitos pasan; longitudes fuera de rango fallan. Cubre FR-003.
- [x] T007 Pruebas del servicio de registro: alta con documento, duplicado genérico, documento inválido, rollback (FR-001, FR-004, FR-005, FR-010)
  - Depende de: T006
  - Archivo(s): `apps/api/src/modules/auth/__tests__/auth.service.spec.ts`
  - Criterio de listo: los casos existen y fallan antes de T011.
- [x] T008 Pruebas del servicio de documento propio: registrar, corregir, corrección bloqueada por `DocumentUsagePort` (FR-006, FR-007)
  - Depende de: T006
  - Archivo(s): `apps/api/src/modules/users/__tests__/user-document.service.spec.ts`
  - Criterio de listo: los casos existen y fallan antes de T012.
- [x] T009 Puerto `DocumentUsagePort` con adaptador que devuelve `false` (D7)
  - Depende de: —
  - Archivo(s): `apps/api/src/modules/users/document-usage.port.ts`
  - Criterio de listo: `004` puede sustituir el adaptador sin cambiar el servicio.
- [x] T010 Repositorios de usuarios y credenciales: campos de documento en memoria y Prisma
  - Depende de: T002
  - Archivo(s): `apps/api/src/modules/users/users.repository.ts`, `apps/api/src/modules/users/prisma-users.repository.ts`
  - Criterio de listo: pasan las pruebas de T007 y T008 en memoria.
- [x] T011 Implementar el alta transaccional en `auth.service.ts` (D4, D5, D6)
  - Depende de: T007, T010
  - Archivo(s): `apps/api/src/modules/auth/auth.service.ts`, `prisma-credentials.repository.ts`
  - Criterio de listo: T007 pasa; el duplicado devuelve el mensaje genérico.
- [x] T012 Implementar el servicio de documento propio (FR-006, FR-007)
  - Depende de: T008, T009, T010
  - Archivo(s): `apps/api/src/modules/users/user-document.service.ts`
  - Criterio de listo: T008 pasa.

## Fase 3: HTTP

- [x] T013 DTOs de `RegisterAccount` y `Document` con `whitelist` y mensajes fijos sin el valor (FR-009)
  - Depende de: T006
  - Archivo(s): `apps/api/src/modules/auth/dto/`, `apps/api/src/modules/users/dto/`
  - Criterio de listo: ningún `errors[]` contiene el número.
- [x] T014 Cambios en `registrations.controller.ts` (campos nuevos y respuesta con documento enmascarado)
  - Depende de: T011, T013
  - Archivo(s): `apps/api/src/modules/auth/registrations.controller.ts`
  - Criterio de listo: coincide con `POST /registrations` del contrato.
- [x] T015 Nuevo `user-document.controller.ts` con `PUT /users/:userId/document` (403 si el `userId` no es el de la sesión)
  - Depende de: T012, T013
  - Archivo(s): `apps/api/src/modules/users/user-document.controller.ts`
  - Criterio de listo: coincide con el contrato.
- [x] T016 [P] E2E de registro: un caso de error por endpoint (`409`, `422`)
  - Depende de: T014
  - Archivo(s): `apps/api/test/registrations-document.e2e-spec.ts`
  - Criterio de listo: cubre FR-001 y FR-005.
- [x] T017 [P] E2E de documento propio: `200`, `403`, `409`, `422`
  - Depende de: T015
  - Archivo(s): `apps/api/test/user-document.e2e-spec.ts`
  - Criterio de listo: cubre FR-006 y FR-007.
- [x] T018 Pruebas de concurrencia: dos registros con el mismo documento (FR-004, NFR-002)
  - Depende de: T011, T016
  - Archivo(s): `apps/api/test/registrations-document.e2e-spec.ts`
  - Criterio de listo: uno se crea y el otro recibe `422` genérico.
- [x] T019 Prueba de privacidad: el número completo no aparece en respuestas, errores ni logs (FR-008, FR-009)
  - Depende de: T016, T017
  - Archivo(s): `apps/api/test/document-privacy.e2e-spec.ts`
  - Criterio de listo: la prueba no encuentra el número en ninguna salida.

## Fase 4: Cierre

- [x] T020 Alta por administrador sin documento en `POST /users` (FR-011)
  - Depende de: T010
  - Archivo(s): `apps/api/src/modules/users/users.service.ts`
  - Criterio de listo: la cuenta se crea sin documento y el CRUD existente sigue en verde.
- [x] T021 `npm run test:all` en `apps/api` en verde
  - Depende de: T018, T019, T020
  - Archivo(s): —
  - Criterio de listo: typecheck, lint, unitarias, E2E y build pasan. Solo entonces `009` pasa a `implemented`.
