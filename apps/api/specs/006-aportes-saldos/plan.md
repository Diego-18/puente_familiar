# Plan de implementación: Aportes y saldos del fondo

**ID de feature**: `006-aportes-saldos` · **Spec**: [`spec.md`](spec.md) · **Fecha**: `2026-11-28`

## Contexto técnico

- NestJS 11 + Express 5, Prisma 7 con puertos de repositorio.
- Depende de `004` (fondo y membresías con permisos), de `005` (conversión con tasas con fecha) y de `009` (la cuenta del aportante tiene documento).
- Módulo nuevo `contributions`. El ledger (`ledger_entries`) lo define esta feature y lo reutilizan `007` y `008`, según `architecture-review.md` R2.

## Constitution check

| Principio | Estado | Justificación |
| --- | --- | --- |
| I. SDD | ✅ | Spec validada; el plan precede a las tareas. |
| II. REST | ✅ | `contributions`, `reversals` y `balances` como recursos. |
| III. Contratos | ✅ | `contracts/openapi.yaml` antes del controlador. |
| IV. Seguridad | ✅ | Permisos validados en el servidor; saldo solo para integrantes. |
| V. Calidad | ✅ | Pruebas por FR; concurrencia; E2E por endpoint. |

## Investigación / decisiones

- **D1. Ledger de partida simple, append-only** (R2): cada línea tiene `direction` (`CREDIT`/`DEBIT`), `amount_minor` entero, `currency`, `usd_amount_minor`, `rate_applied`, `rate_as_of`, `source`, `reference_type`, `reference_id`, `idempotency_key` y `created_at`. Ninguna línea se actualiza ni se borra. Alternativa rechazada: un campo `balance` mutable.
- **D2. Saldo contable en USD único** (propuesta de la spec, aceptada por el agente con certeza ≥ 80 %). Los aportes en otras monedas se convierten a USD con la tasa de la fecha del aporte, y el monto original se guarda. Alternativa rechazada: un saldo por moneda, que obliga a decidir cómo se convierten los retiros.
- **D3. Dinero como entero** (R4): `amount_minor` en centavos; la conversión usa el servicio de `005`.
- **D4. Idempotencia obligatoria** (R5): el alta exige la cabecera `Idempotency-Key` (UUID), con restricción `UNIQUE (fund_id, idempotency_key)`. Repetir la misma clave con el mismo cuerpo devuelve el resultado original (`200`); con otro cuerpo, `409`.
- **D5. Anulación como contraentrada**: crea una línea `DEBIT` que referencia el aporte. El aporte original no cambia (FR-005).
- **D6. Simulado**: toda línea de aporte lleva `source = 'SIMULATED'`.
- **D7. Visibilidad**: cada integrante ve sus aportes; con `canViewIndividualContributions`, ve los de todos (FR-006).

### Decisiones tomadas al implementar (certeza ≥ 80 %, §VI)

- **D8. Fecha del aporte** (FR-001): es la del registro (`createdAt`). El contrato no admite fecha en el alta y `005` solo convierte con la tasa vigente.
- **D9. Tasa guardada**: `rate_applied` son unidades de la moneda por USD. La tasa efectiva inversa, a 8 decimales, no reproduce el monto.
- **D10. Quién anula**: solo el aportante, mientras sea integrante activo (historia 3). Quien puede ver aportes ajenos recibe `403`; quien no, `404` (FR-006). La spec no concede anulación al administrador.
- **D11. Monto mínimo**: un aporte que equivale a menos de un centavo de USD se rechaza con `422`.
- **D12. Transacción**: `LedgerStore` reutiliza el bloqueo de fila del fondo de `004`; libro mayor, membresía y auditoría se confirman juntos.
- **D13. CORS**: `Idempotency-Key` se añade a las cabeceras permitidas.
- **Para `007`**: al introducir reservas, anular un aporte no debe dejar el saldo disponible en negativo; hoy no puede ocurrir porque no hay salidas.

## Modelo de datos

Tabla `ledger_entries`:

| Campo | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | `uuid` | no | PK |
| `fund_id` | `uuid` | no | FK → `funds` |
| `direction` | `text` | no | `CREDIT` o `DEBIT` |
| `amount_minor` | `bigint` | no | `CHECK (amount_minor > 0)`, en centavos de `currency` |
| `currency` | `char(3)` | no | una de las seis |
| `usd_amount_minor` | `bigint` | no | equivalente en USD, centavos |
| `rate_applied` | `numeric(18,8)` | sí | tasa usada si `currency <> 'USD'` |
| `rate_as_of` | `timestamptz(3)` | sí | fecha de origen de la tasa |
| `source` | `text` | no | `SIMULATED` en esta feature |
| `reference_type` | `text` | no | `contribution`, `reversal` (y `withdrawal` en `007`) |
| `reference_id` | `uuid` | no | |
| `actor_user_id` | `uuid` | no | FK → `users` |
| `idempotency_key` | `uuid` | sí | obligatoria en altas |
| `note` | `varchar(280)` | sí | |
| `created_at` | `timestamptz(3)` | no | |

- Únicos: `(fund_id, idempotency_key)`; `(reference_type, reference_id, direction)` para impedir dos anulaciones del mismo aporte.
- `CHECK`: si `currency = 'USD'`, `rate_applied` es nulo.
- Sin `UPDATE` ni `DELETE` en el repositorio (R2).

**Saldo contable** = suma de `usd_amount_minor` con `CREDIT` menos `DEBIT`, por fondo. **Saldo de referencia** = saldo contable convertido a la moneda pedida con la tasa vigente, marcado como estimado.

## Contratos

- HTTP: [`contracts/openapi.yaml`](contracts/openapi.yaml): `contributions`, `reversals` y `balances`.
- Eventos: `contribution.created` y `contribution.reversed` se registran en `audit_events` (`004`) para que `008` los lea.

## Impacto en módulos existentes

- `funds` (`004`): lee membresías y permisos; no cambia su contrato.
- `exchange-rates` (`005`): usa el servicio de conversión con la fecha del aporte.
- `007` y `008`: reutilizan `ledger_entries`.

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
| --- | --- | --- | --- |
| R1. Doble aporte por reintento de red | Alta | Alto | `Idempotency-Key` con restricción única (D4). |
| R2. Anulación concurrente del mismo aporte | Baja | Alto | Restricción única de referencia y bloqueo de fila del fondo. |
| R3. Redondeo que no cuadra con la suma | Media | Medio | Conversión una sola vez al registrar; el saldo suma montos ya convertidos. |
| R4. Confundir saldo de referencia con contable | Media | Alto | Campos separados y `estimated: true` en la respuesta (FR-004). |

## Estructura de archivos

```
apps/api/src/modules/contributions/
├── contributions.module.ts
├── contributions.controller.ts      # POST/GET /funds/:fundId/contributions
├── reversals.controller.ts          # POST /funds/:fundId/contributions/:id/reversals
├── balances.controller.ts           # GET /funds/:fundId/balances
├── contributions.service.ts
├── ledger.repository.ts             # puerto, compartido con 007 y 008
├── prisma-ledger.repository.ts
├── in-memory-ledger.repository.ts
├── dto/
└── __tests__/
apps/api/prisma/migrations/<ts>_ledger_entries/migration.sql
```

## Fases de implementación

1. Contrato y tabla `ledger_entries`.
2. Núcleo: idempotencia, conversión, anulación y saldos, con pruebas primero.
3. HTTP: controladores, DTOs y E2E con caso de error.
4. Integración: módulo en `AppModule`; `npm run test:all`.

## Complexity tracking

| Violación | Por qué se necesita | Alternativa rechazada | Validada por |
| --- | --- | --- | --- |
| Ninguna | — | — | — |

## Verificación

- Aporte de 300 USD: saldo contable de 300 USD.
- Aporte en EUR: monto original y equivalente en USD con la tasa de la fecha.
- Reintento con la misma clave: un solo aporte.
- Anulación: el saldo baja y el aporte original no cambia.
- Dos anulaciones simultáneas del mismo aporte: solo una se registra.
- `npm run test:all` en verde.
