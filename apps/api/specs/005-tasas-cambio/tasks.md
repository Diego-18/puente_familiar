# Plan de tareas: Tasas de cambio de referencia

**ID de feature**: `005-tasas-cambio` · **Plan**: [`plan.md`](plan.md) · **Estado**: `tasked`

> `[ ]` pendiente · `[P]` paralelo. Cada tarea lleva `Depende de:` y `Criterio de listo:`.

## Fase 1: Contrato y datos

- [ ] T001 Revisar `contracts/openapi.yaml` contra `spec.md` (FR-001 a FR-008)
  - Depende de: —
  - Archivo(s): `contracts/openapi.yaml`
  - Criterio de listo: `GET /exchange-rates` y `GET /conversions` cubren FR-001, FR-004, FR-005, FR-006, FR-007, FR-008.
- [ ] T002 Tabla `exchange_rates` con `CHECK` de monedas y tasa positiva, y único `(quote, source_updated_at)`
  - Depende de: T001
  - Archivo(s): `apps/api/prisma/schema.prisma`, `apps/api/prisma/migrations/<ts>_exchange_rates/migration.sql`
  - Criterio de listo: la migración se aplica en local. Cubre FR-002 y FR-003.

## Fase 2: Núcleo (pruebas primero)

- [ ] T003 [P] Pruebas de conversión: 300 USD a COP, redondeo al centavo, par inválido (FR-001, FR-003, FR-004; D4, D5)
  - Depende de: —
  - Archivo(s): `apps/api/src/modules/exchange-rates/__tests__/exchange-rates.service.spec.ts`
  - Criterio de listo: los casos existen y fallan antes de T008.
- [ ] T004 [P] Pruebas de refresco: captura diaria, consultas concurrentes con una sola llamada a la fuente, captura de más de 24 h (FR-001, FR-002)
  - Depende de: —
  - Archivo(s): `apps/api/src/modules/exchange-rates/__tests__/exchange-rates.service.spec.ts`
  - Criterio de listo: los casos existen y fallan antes de T008.
- [ ] T005 [P] Pruebas de fallo: se conserva la última tasa; sin tasa, `503`; tasa de más de 48 h marcada (FR-005, FR-006; D2, D3)
  - Depende de: —
  - Archivo(s): `apps/api/src/modules/exchange-rates/__tests__/exchange-rates.service.spec.ts`
  - Criterio de listo: los casos existen y fallan antes de T008.
- [ ] T006 Puerto `ExchangeRatesRepository` y adaptador en memoria
  - Depende de: T002
  - Archivo(s): `apps/api/src/modules/exchange-rates/exchange-rates.repository.ts`, `in-memory-exchange-rates.repository.ts`
  - Criterio de listo: pasa el typecheck; lee la última captura por moneda.
- [ ] T007 Cliente de la fuente con tiempo límite y validación de respuesta (R1)
  - Depende de: —
  - Archivo(s): `apps/api/src/modules/exchange-rates/open-er-api.client.ts` y su prueba
  - Criterio de listo: una respuesta sin las seis monedas se rechaza sin tocar la última captura.
- [ ] T008 Implementar `exchange-rates.service.ts`: refresco perezoso (D1), fallo (D2), desactualización (D3) y conversión (D4, D5)
  - Depende de: T003, T004, T005, T006, T007
  - Archivo(s): `apps/api/src/modules/exchange-rates/exchange-rates.service.ts`
  - Criterio de listo: T003 a T005 pasan.

## Fase 3: Persistencia y HTTP

- [ ] T009 Adaptador Prisma `prisma-exchange-rates.repository.ts`
  - Depende de: T006, T008
  - Archivo(s): `apps/api/src/modules/exchange-rates/prisma-exchange-rates.repository.ts`
  - Criterio de listo: las mismas pruebas que el adaptador en memoria pasan con Prisma.
- [ ] T010 [P] DTOs de consulta (`from`, `to`, `amountMinor`) y de respuesta
  - Depende de: T001
  - Archivo(s): `apps/api/src/modules/exchange-rates/dto/`
  - Criterio de listo: monedas fuera de la lista y montos no enteros fallan con `422`.
- [ ] T011 Controlador `exchange-rates.controller.ts` (`GET /exchange-rates`, `GET /conversions`)
  - Depende de: T008, T010
  - Archivo(s): `apps/api/src/modules/exchange-rates/exchange-rates.controller.ts`
  - Criterio de listo: coincide con el contrato; incluye `attribution` en cada respuesta (FR-007).
- [ ] T012 E2E de `GET /exchange-rates` con un caso de error (`401`)
  - Depende de: T011
  - Archivo(s): `apps/api/test/exchange-rates.e2e-spec.ts`
  - Criterio de listo: cubre FR-002, FR-007 y FR-008.
- [ ] T013 E2E de `GET /conversions` con casos `422` y `503`
  - Depende de: T011
  - Archivo(s): `apps/api/test/exchange-rates.e2e-spec.ts`
  - Criterio de listo: cubre FR-001, FR-004 y FR-006.

## Fase 4: Cierre

- [ ] T014 Registrar `ExchangeRatesModule` en `AppModule`
  - Depende de: T011
  - Archivo(s): `apps/api/src/app.module.ts`
  - Criterio de listo: la aplicación arranca y responde en `/api/v1/exchange-rates`.
- [ ] T015 Paridad de Swagger con el contrato
  - Depende de: T014
  - Archivo(s): `apps/api/src/modules/exchange-rates/*.controller.ts`
  - Criterio de listo: rutas, códigos y esquemas coinciden con `contracts/openapi.yaml`.
- [ ] T016 `npm run test:all` en `apps/api` en verde
  - Depende de: T012, T013, T015
  - Archivo(s): —
  - Criterio de listo: todas las pruebas pasan. Solo entonces `005` pasa a `implemented`.
