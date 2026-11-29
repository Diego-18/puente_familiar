# Plan de implementación: Solicitudes de retiro, aprobación y desembolso simulado

**ID de feature**: `007-retiros-aprobacion` · **Spec**: [`spec.md`](spec.md) · **Fecha**: `2026-11-28`

## Contexto técnico

- NestJS 11 + Express 5, Prisma 7 con puertos de repositorio.
- Depende de `004` (permisos), `005` (conversión), `006` (ledger y saldos).
- Módulo nuevo `withdrawals`. Escribe en `ledger_entries` (`006`) solo al desembolsar.

## Constitution check

| Principio | Estado | Justificación |
| --- | --- | --- |
| I. SDD | ✅ | Spec validada; el plan precede a las tareas. |
| II. REST | ✅ | `withdrawals` como recurso; el desembolso es el sub-recurso `disbursements`; sin verbos. |
| III. Contratos | ✅ | `contracts/openapi.yaml` antes del controlador. |
| IV. Seguridad | ✅ | Autoaprobación prohibida; permisos en servidor. |
| V. Calidad | ✅ | Concurrencia sobre el saldo; máquina de estados con pruebas; E2E por endpoint. |

## Investigación / decisiones

- **D1. Tasa fijada al aprobar** (propuesta de la spec, aceptada por el agente con certeza ≥ 80 %). La solicitud muestra una estimación; la aprobación fija tasa y monto final en la moneda de entrega.
- **D2. Reserva al solicitar**: la solicitud reserva su equivalente en USD contra el saldo contable. Saldo disponible = contable − reservas activas (`pending` y `approved`). Alternativa rechazada: descontar al aprobar, que permitiría sobregirar con varias solicitudes aprobadas.
- **D3. Descuento al desembolsar**: solo el desembolso escribe `DEBIT` en el ledger (`reference_type = 'withdrawal'`, `source = 'SIMULATED'`). Así se cumple que `APPROVED ≠ DISBURSED` (`docs/architecture-review.md` §1).
- **D4. Máquina de estados** (architecture-review §2.7, R8): `pending → approved → disbursed`; `pending → rejected`; `pending → cancelled`. Las transiciones son condicionales (`WHERE status = ...`) en la base (R5).
- **D5. Autoaprobación prohibida**: el administrador que pidió el retiro no puede aprobarlo ni desembolsarlo (FR-004).
- **D6. Idempotencia** (R5): creación y desembolso exigen `Idempotency-Key`.
- **D7. Concurrencia**: la reserva se crea bajo bloqueo de fila del fondo (`SELECT … FOR UPDATE`), así dos solicitudes simultáneas no superan el saldo (NFR-001).

## Modelo de datos

Tabla `withdrawals`:

| Campo | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | `uuid` | no | PK |
| `fund_id` | `uuid` | no | FK → `funds` |
| `beneficiary_user_id` | `uuid` | no | FK → `users` |
| `usd_amount_minor` | `bigint` | no | `CHECK (> 0)`; reservado en USD |
| `delivery_currency` | `char(3)` | no | una de las seis |
| `delivery_amount_minor` | `bigint` | sí | fijado al aprobar |
| `rate_applied` | `numeric(18,8)` | sí | fijada al aprobar |
| `rate_as_of` | `timestamptz(3)` | sí | fecha de origen de la tasa |
| `status` | `text` | no | `pending`, `approved`, `rejected`, `cancelled`, `disbursed` |
| `rejection_reason` | `varchar(280)` | sí | obligatorio si `rejected` |
| `simulated` | `boolean` | no | `true` al desembolsar |
| `idempotency_key` | `uuid` | no | `UNIQUE (fund_id, idempotency_key)` |
| `requested_at`, `approved_at`, `disbursed_at` | `timestamptz(3)` | sí | |
| `decided_by_user_id` | `uuid` | sí | FK → `users` |

- `CHECK`: `status` en `approved` o posterior implica `delivery_amount_minor` y `rate_applied` informados.
- `CHECK`: `status = 'rejected'` implica `rejection_reason` informado.
- Reservas activas = `sum(usd_amount_minor)` con `status IN ('pending','approved')`.

## Contratos

- HTTP: [`contracts/openapi.yaml`](contracts/openapi.yaml): `withdrawals` y `disbursements`.
- Eventos: cada transición escribe `audit_events` (`004`), que lee `008` para notificar.

## Impacto en módulos existentes

- `contributions` (`006`): lee el saldo contable y escribe el `DEBIT` vía el puerto del ledger.
- `exchange-rates` (`005`): fija la tasa al aprobar.
- `funds` (`004`): permisos `canRequestWithdrawal` y `canApproveWithdrawal`.

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
| --- | --- | --- | --- |
| R1. Sobregiro por solicitudes simultáneas | Media | Alto | Bloqueo de fila del fondo al reservar (D7); prueba de concurrencia. |
| R2. Aprobación o desembolso duplicados | Media | Alto | Transiciones condicionales y `Idempotency-Key` (D4, D6). |
| R3. La tasa cambia entre solicitud y aprobación | Alta | Bajo | Estimación visible y tasa fijada al aprobar (D1). |
| R4. Reserva huérfana tras rechazo | Baja | Medio | El disponible se calcula con estados activos; no hay reserva separada que limpiar. |

## Estructura de archivos

```
apps/api/src/modules/withdrawals/
├── withdrawals.module.ts
├── withdrawals.controller.ts        # /funds/:fundId/withdrawals[/:id]
├── disbursements.controller.ts      # POST /funds/:fundId/withdrawals/:id/disbursements
├── withdrawals.service.ts           # máquina de estados (D4), reserva (D2), autoaprobación (D5)
├── withdrawals.repository.ts        # puerto
├── prisma-withdrawals.repository.ts
├── in-memory-withdrawals.repository.ts
├── dto/
└── __tests__/
apps/api/prisma/migrations/<ts>_withdrawals/migration.sql
```

## Fases de implementación

1. Contrato y tabla `withdrawals`.
2. Núcleo: máquina de estados, reserva, autoaprobación y desembolso, con pruebas primero.
3. HTTP: controladores, DTOs y E2E con caso de error.
4. Integración: módulo en `AppModule`; `npm run test:all`.

## Complexity tracking

| Violación | Por qué se necesita | Alternativa rechazada | Validada por |
| --- | --- | --- | --- |
| Ninguna | — | — | — |

## Verificación

- Solicitud de 100 USD con 300 USD de saldo: reserva de 100 USD.
- Solicitud que supera el disponible: `409`.
- Aprobación fija tasa y monto en COP.
- Autoaprobación: `403`.
- Desembolso: `DEBIT` en el ledger, `simulated = true`, el saldo baja 100 USD.
- Rechazo y cancelación liberan la reserva.
- Dos solicitudes simultáneas por el mismo saldo: solo una se acepta.
- `npm run test:all` en verde.
