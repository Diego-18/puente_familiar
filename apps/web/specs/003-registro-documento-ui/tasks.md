# Plan de tareas: Documento de identidad en el registro (web)

**ID de feature**: `003-registro-documento-ui` · **Plan**: [`plan.md`](plan.md) · **Estado**: `implemented`

> `[ ]` pendiente · `[P]` paralelo. Cada tarea lleva `Depende de:` y `Criterio de listo:`.

## Fase 0: Prerrequisitos

- [x] T001 Confirmar que `009` está implementada en la API
  - Depende de: `009/T021`
  - Archivo(s): —
  - Criterio de listo: `POST /registrations` acepta país, tipo y número.
- [x] T002 Confirmar que existe Vitest en `apps/web`
  - Depende de: `002/T002`
  - Archivo(s): —
  - Criterio de listo: `npx vitest run` funciona.

## Fase 1: Catálogo (pruebas primero)

- [x] T003 Prueba de igualdad: catálogo de la interfaz frente al catálogo de la API (D1)
  - Depende de: T002
  - Archivo(s): `apps/web/app/composables/__tests__/useDocumentCatalog.spec.ts`
  - Criterio de listo: la prueba falla hasta que T004 esté hecho.
- [x] T004 Implementar `useDocumentCatalog.ts` con los tipos por país
  - Depende de: T003
  - Archivo(s): `apps/web/app/composables/useDocumentCatalog.ts`
  - Criterio de listo: T003 pasa; un tipo fuera del país no se ofrece (FR-002).

## Fase 2: Registro

- [x] T005 Servicio `auth.ts`: `register` envía país, tipo y número normalizados (FR-001, FR-003)
  - Depende de: T001, T004
  - Archivo(s): `apps/web/app/services/auth.ts`
  - Criterio de listo: la petición cumple el contrato de `009`.
- [x] T006 Formulario de `registro.vue` con país, tipo filtrado y número (FR-001, FR-002)
  - Depende de: T005
  - Archivo(s): `apps/web/app/pages/registro.vue`
  - Criterio de listo: la Historia 1 funciona; el doble envío queda bloqueado (FR-006).
- [x] T007 Mensaje genérico ante documento duplicado (FR-004)
  - Depende de: T006
  - Archivo(s): `apps/web/app/pages/registro.vue`
  - Criterio de listo: se muestra "no se pudo completar el registro" y no se revela si el documento existe.

## Fase 3: Cuentas existentes

- [x] T008 Banner `DocumentRegisterBanner.vue` para cuentas sin documento (FR-005; D3)
  - Depende de: T001
  - Archivo(s): `apps/web/app/components/DocumentRegisterBanner.vue`
  - Criterio de listo: aparece solo si `document` es nulo.
- [x] T009 Página `perfil/documento.vue` con `PUT /users/{userId}/document` (FR-005)
  - Depende de: T008, T004
  - Archivo(s): `apps/web/app/pages/perfil/documento.vue`, `apps/web/app/services/auth.ts`
  - Criterio de listo: la Historia 2 funciona; el número no queda en la URL (FR-007).

## Fase 4: Verificación

- [x] T010 Revisión de FR-007: el documento no aparece en la URL ni en `localStorage`
  - Depende de: T006, T009
  - Archivo(s): —
  - Criterio de listo: revisión registrada en la descripción del PR.
- [x] T011 `npm run typecheck`, `npm run build` y pruebas en verde
  - Depende de: T010
  - Archivo(s): —
  - Criterio de listo: los tres pasan. Solo entonces `003-registro-documento-ui` pasa a `implemented`.

## Notas de implementación (2026-11-29)

- El catálogo vive en `app/utils/documents.ts` (T004) y su prueba en `app/utils/__tests__/documents.spec.ts` (T003).
- El aviso para cuentas sin documento va dentro de `pages/index.vue` (T008): tiene un solo uso.
- El mensaje ante documento duplicado es el genérico que devuelve la API (T007).
