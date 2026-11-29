# Plan de tareas: Pantallas del fondo familiar

**ID de feature**: `002-fondos-ui` · **Plan**: [`plan.md`](plan.md) · **Estado**: `tasked`

> `[ ]` pendiente · `[P]` paralelo. Cada tarea lleva `Depende de:` y `Criterio de listo:`.

## Fase 0: Prerrequisitos

- [ ] T001 Confirmar que las API de `004` a `008` están implementadas y su contrato se cumple
  - Depende de: `004/T032`, `005/T016`, `006/T019`, `007/T019`, `008/T017`
  - Archivo(s): —
  - Criterio de listo: los endpoints responden según su contrato en la demo.
- [x] T002 Añadir Vitest como dependencia de desarrollo de `apps/web` (desviación de §V)
  - Depende de: —
  - Archivo(s): `apps/web/package.json`, `apps/web/vitest.config.ts`
  - Criterio de listo: `npx vitest run` ejecuta sin pruebas y termina en verde.

## Fase 1: Servicios HTTP y tipos

- [ ] T003 [P] Servicios `funds.ts`, `ledger.ts`, `withdrawals.ts`, `notifications.ts`, `rates.ts` (solo cliente HTTP)
  - Depende de: T001
  - Archivo(s): `apps/web/app/services/*.ts`
  - Criterio de listo: cada función corresponde a una operación del contrato; sin lógica de negocio.

## Fase 2: Composables (pruebas primero)

- [ ] T004 [P] Pruebas de `useMoney`: formato desde centavos, moneda y decimales; sin pérdida de precisión (FR-002; D1)
  - Depende de: T002
  - Archivo(s): `apps/web/app/composables/__tests__/useMoney.spec.ts`
  - Criterio de listo: los casos fallan antes de T006.
- [ ] T005 [P] Pruebas de `useIdempotencyKey`: misma clave en reintentos, nueva clave al cambiar el cuerpo (FR-008; D2)
  - Depende de: T002
  - Archivo(s): `apps/web/app/composables/__tests__/useIdempotencyKey.spec.ts`
  - Criterio de listo: los casos fallan antes de T007.
- [ ] T006 Implementar `useMoney.ts`
  - Depende de: T004
  - Archivo(s): `apps/web/app/composables/useMoney.ts`
  - Criterio de listo: T004 pasa.
- [ ] T007 Implementar `useIdempotencyKey.ts` y `useRateAttribution.ts`
  - Depende de: T005
  - Archivo(s): `apps/web/app/composables/useIdempotencyKey.ts`, `useRateAttribution.ts`
  - Criterio de listo: T005 pasa; la atribución viene de la API (FR-007).

## Fase 3: Stores

- [ ] T008 [P] Pruebas de `funds.ts` y `withdrawals.ts`: permisos derivados de la API; acciones ocultas sin permiso (FR-005; D4)
  - Depende de: T002, T003
  - Archivo(s): `apps/web/app/stores/__tests__/funds.spec.ts`, `withdrawals.spec.ts`
  - Criterio de listo: los casos fallan antes de T009.
- [ ] T009 Implementar stores `funds.ts`, `ledger.ts`, `withdrawals.ts`, `notifications.ts`
  - Depende de: T003, T008
  - Archivo(s): `apps/web/app/stores/*.ts`
  - Criterio de listo: T008 pasa.

## Fase 4: Componentes y páginas

- [ ] T010 [P] `BalanceCard` y `ReferenceEstimate`: saldo contable y de referencia con etiquetas distintas (FR-002, FR-003, FR-004)
  - Depende de: T006, T007
  - Archivo(s): `apps/web/app/components/funds/BalanceCard.vue`, `ReferenceEstimate.vue`
  - Criterio de listo: la referencia nunca aparece sin la leyenda de estimado.
- [ ] T011 [P] `SimulatedBadge`, `MaskedDocument`, `MemberList`, `MovementList`, `NotificationBell`
  - Depende de: T006
  - Archivo(s): `apps/web/app/components/funds/`, `apps/web/app/components/notifications/`
  - Criterio de listo: el desembolso se muestra como simulado (FR-006); el documento aparece enmascarado (FR-010).
- [ ] T012 Páginas de fondos: lista, creación e invitaciones pendientes (Historia 1, FR-001)
  - Depende de: T009, T011
  - Archivo(s): `apps/web/app/pages/fondos/index.vue`, `nuevo.vue`
  - Criterio de listo: Carlos crea el fondo e invita por documento.
- [ ] T013 Páginas de detalle, aporte y saldos (Historia 2)
  - Depende de: T010, T012
  - Archivo(s): `apps/web/app/pages/fondos/[fundId]/index.vue`, `aportar.vue`
  - Criterio de listo: 300 USD se muestran en contable y en referencia separados.
- [ ] T014 Páginas de solicitud y decisión de retiros (Historia 3, FR-004, FR-005)
  - Depende de: T010, T012
  - Archivo(s): `apps/web/app/pages/fondos/[fundId]/retiros/nuevo.vue`, `retiros/[withdrawalId].vue`
  - Criterio de listo: Andrea ve el estimado antes de confirmar; María ve aprobar y rechazar solo con permiso.
- [ ] T015 Páginas de integrantes, historial y avisos (FR-007, FR-009; Historia 4)
  - Depende de: T011, T012
  - Archivo(s): `apps/web/app/pages/fondos/[fundId]/integrantes.vue`, `historial.vue`, `apps/web/app/pages/notificaciones.vue`
  - Criterio de listo: un aviso no leído se marca al abrirlo.

## Fase 5: Verificación

- [ ] T016 Revisar que ningún dato del fondo aparece en la URL ni en `localStorage` (NFR-003)
  - Depende de: T013, T014, T015
  - Archivo(s): —
  - Criterio de listo: revisión registrada en la descripción del PR.
- [ ] T017 Diseño móvil a 360 px sin desplazamiento horizontal (SC-003)
  - Depende de: T015
  - Archivo(s): —
  - Criterio de listo: verificado en el navegador a 360 px.
- [ ] T018 `npm run typecheck`, `npm run build` y pruebas Vitest en `apps/web` en verde
  - Depende de: T016, T017
  - Archivo(s): —
  - Criterio de listo: los tres comandos pasan. Solo entonces `002-fondos-ui` pasa a `implemented`.
