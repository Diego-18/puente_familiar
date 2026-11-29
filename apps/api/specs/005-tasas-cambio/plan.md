# Plan de implementación: Tasas de cambio de referencia

**ID de feature**: `005-tasas-cambio` · **Spec**: [`spec.md`](spec.md) · **Fecha**: `2026-11-28`

## Contexto técnico

- NestJS 11 + Express 5, Prisma 7 con puertos de repositorio; adaptador en memoria sin `DATABASE_URL`.
- Fuente: `https://open.er-api.com/v6/latest/USD`, sin clave, actualización diaria, atribución obligatoria (verificado: devuelve EUR, COP, ARS, MXN y BRL).
- Módulo nuevo `exchange-rates`. Sin dependencias nuevas: cliente HTTP con `fetch` nativo de Node ≥ 20.

## Constitution check

| Principio | Estado | Justificación |
| --- | --- | --- |
| I. SDD | ✅ | Spec validada; plan precede a tareas. |
| II. REST | ✅ | Recursos `exchange-rates` y `conversions` (sustantivos, kebab-case). |
| III. Contratos | ✅ | `contracts/openapi.yaml` antes del controlador. |
| IV. Seguridad | ✅ | Sin secretos (la fuente no usa clave). Cliente con tiempo límite. Atribución en la respuesta. |
| V. Calidad | ✅ | Pruebas con fuente simulada; E2E por endpoint. |

## Investigación / decisiones

- **D1. Refresco perezoso, sin planificador.** Al consultar, si la última captura tiene más de 24 h, se refresca una vez; las consultas concurrentes esperan la misma promesa. Alternativa rechazada: `@nestjs/schedule`, una dependencia nueva para una tarea diaria.
- **D2. Fallo de la fuente**: se conserva la última tasa válida y se registra el error (FR-006). Si no hay ninguna, la consulta responde `503` (RFC 7807, sin detalles internos).
- **D3. Desactualizada**: una tasa con más de 48 h se marca `stale: true` (FR-005).
- **D4. Dinero como entero** (R4 de `architecture-review.md`): montos en centavos (las seis monedas usan 2 decimales). La tasa se guarda como `numeric(18,8)`. La conversión redondea al centavo más cercano (medio hacia par). Alternativa rechazada: `float`, prohibido por R4.
- **D5. Conversión por USD**: `A→B = A × tasa(B) / tasa(A)`, con tasas de la base USD (FR-004).
- **D6. Sin exposición de la fuente cruda** (FR-008): solo se devuelven tasas calculadas y conversiones.

## Modelo de datos

Tabla `exchange_rates`:

| Campo | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | `uuid` | no | PK |
| `base` | `char(3)` | no | siempre `USD` |
| `quote` | `char(3)` | no | `CHECK (quote IN ('USD','EUR','COP','ARS','MXN','BRL'))` |
| `rate` | `numeric(18,8)` | no | `CHECK (rate > 0)` |
| `source_updated_at` | `timestamptz(3)` | no | `time_last_update_utc` de la fuente |
| `fetched_at` | `timestamptz(3)` | no | cuándo se capturó |
| `source` | `varchar(32)` | no | `open.er-api` |

- Único: `(quote, source_updated_at)`. Índice: `(quote, fetched_at DESC)`.

## Contratos

- HTTP: [`contracts/openapi.yaml`](contracts/openapi.yaml): `GET /exchange-rates` y `GET /conversions`.
- Eventos: ninguno.

## Impacto en módulos existentes

- Ninguno sobre endpoints existentes. `006` y `007` consumen el servicio de conversión; no leen la tabla directamente.

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
| --- | --- | --- | --- |
| R1. La fuente cambia su formato o deja de responder | Media | Medio | Validación de la respuesta; se conserva la última tasa (D2). |
| R2. Límite de peticiones (`429`) | Baja | Bajo | Una captura al día; espera antes de reintentar. |
| R3. Atribución omitida en la interfaz | Media | Medio | Campo `attribution` obligatorio en la respuesta (FR-007). |

## Estructura de archivos

```
apps/api/src/modules/exchange-rates/
├── exchange-rates.module.ts
├── exchange-rates.controller.ts     # GET /exchange-rates, GET /conversions
├── exchange-rates.service.ts        # refresco perezoso (D1), conversión (D5)
├── exchange-rates.repository.ts     # puerto
├── open-er-api.client.ts            # cliente de la fuente, con tiempo límite
├── prisma-exchange-rates.repository.ts
├── in-memory-exchange-rates.repository.ts
├── dto/
└── __tests__/
```

## Fases de implementación

1. Contrato y tabla.
2. Núcleo: conversión, refresco y fallo de la fuente, con pruebas primero.
3. HTTP: controlador, DTOs y E2E.
4. Integración: módulo en `AppModule`; `npm run test:all`.

## Complexity tracking

| Violación | Por qué se necesita | Alternativa rechazada | Validada por |
| --- | --- | --- | --- |
| Ninguna | — | — | — |

## Verificación

- Pruebas con fuente simulada: refresco, fallo con última tasa, tasa desactualizada, par no soportado.
- Conversión: 300 USD a COP, con redondeo al centavo.
- E2E: cada endpoint con un caso de error.
- `npm run test:all` en verde.
