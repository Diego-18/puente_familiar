# Modelo de datos: Fondos familiares, integrantes y roles

**ID de feature**: `004-fondos-roles` · **Plan**: [`plan.md`](plan.md) · **Fecha**: `2026-11-28`

Convenciones del repo (ver `apps/api/prisma/schema.prisma`): nombres de modelo en
PascalCase con `@@map` a `snake_case` plural, claves `uuid` con `@db.Uuid`,
fechas `Timestamptz(3)`. Los montos no aparecen en esta feature.

## Columnas que añade `009` a `users`

| Campo | Tipo | Nulo | Restricción |
| --- | --- | --- | --- |
| `country` | `char(2)` | sí | ISO 3166-1 alfa-2; del catálogo de `009` |
| `document_type` | `varchar(8)` | sí | del catálogo del país |
| `document_number` | `varchar(32)` | sí | normalizado: mayúsculas, sin espacios, puntos ni guiones |

- Restricción: los tres campos son todos nulos o todos informados (`CHECK`).
- Único: `(country, document_type, document_number)`. En PostgreSQL los nulos no colisionan, así que las cuentas sin documento no chocan entre sí.

## `funds`

| Campo | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | `uuid` | no | PK, `gen_random_uuid()` |
| `name` | `varchar(120)` | no | `CHECK (length(trim(name)) > 0)` |
| `base_currency` | `char(3)` | no | default `'USD'`; `CHECK (base_currency = 'USD')` en el MVP |
| `created_by` | `uuid` | no | FK → `users.id`, `ON DELETE RESTRICT` |
| `created_at` | `timestamptz(3)` | no | |
| `updated_at` | `timestamptz(3)` | no | |

Índices: `created_by`. Un fondo no se borra en el MVP.

## `fund_members`

| Campo | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | `uuid` | no | PK |
| `fund_id` | `uuid` | no | FK → `funds.id`, `ON DELETE RESTRICT` |
| `user_id` | `uuid` | no | FK → `users.id`, `ON DELETE RESTRICT` |
| `roles` | `text[]` | no | `CHECK (cardinality(roles) >= 1)`; valores en `{contributor, administrator, beneficiary}` |
| `can_contribute` | `boolean` | no | default `false` |
| `can_request_withdrawal` | `boolean` | no | default `false` |
| `can_approve_withdrawal` | `boolean` | no | default `false`; `CHECK (NOT can_approve_withdrawal OR 'administrator' = ANY(roles))` |
| `can_view_individual_contributions` | `boolean` | no | default `false` |
| `status` | `text` | no | `active` o `removed`; `CHECK` |
| `joined_at` | `timestamptz(3)` | no | |
| `removed_at` | `timestamptz(3)` | sí | obligatorio si `status = 'removed'` (`CHECK`) |

- Único: `(fund_id, user_id)`. Retirar y volver a invitar reactiva la fila; no crea otra. Garantiza una sola membresía por fondo (spec, Entidades).
- Índices: `(user_id, status)` para "mis fondos"; `(fund_id, status)` para listar integrantes.
- Invariante "al menos un administrador activo por fondo": la comprueba el servicio dentro de la transacción, bajo `SELECT … FOR UPDATE` sobre `funds`. No se expresa como `CHECK` porque cruza filas.

## `fund_invitations`

| Campo | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | `uuid` | no | PK |
| `fund_id` | `uuid` | no | FK → `funds.id`, `ON DELETE RESTRICT` |
| `country` | `char(2)` | no | del catálogo de `009` |
| `document_type` | `varchar(8)` | no | del catálogo de `009` |
| `document_number` | `varchar(32)` | no | normalizado, igual que en `users` |
| `roles` | `text[]` | no | `CHECK (cardinality(roles) >= 1)` |
| `status` | `text` | no | `pending`, `accepted`, `rejected`, `cancelled`, `expired` |
| `created_by` | `uuid` | no | FK → `users.id`, `ON DELETE RESTRICT` |
| `created_at` | `timestamptz(3)` | no | |
| `expires_at` | `timestamptz(3)` | no | `created_at + 30 días` |
| `responded_at` | `timestamptz(3)` | sí | al pasar a estado final |

Índices:

- **Único parcial** (migración SQL manual): `UNIQUE (fund_id, country, document_type, document_number) WHERE status = 'pending'`. Impide dos invitaciones pendientes al mismo documento en el mismo fondo (R3).
- `(country, document_type, document_number, status)`: para "mis invitaciones pendientes".
- `(fund_id, status)`: para listar invitaciones del fondo.

`expired` se escribe al responder o al listar una invitación cuyo `expires_at` ya pasó (R6).

## `audit_events`

| Campo | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | `uuid` | no | PK |
| `actor_user_id` | `uuid` | no | FK → `users.id`, `ON DELETE RESTRICT` |
| `fund_id` | `uuid` | sí | FK → `funds.id`; nulo solo en eventos sin fondo |
| `action` | `varchar(64)` | no | p. ej. `fund.created`, `member.roles_changed`, `invitation.accepted` |
| `entity` | `varchar(32)` | no | `fund`, `member`, `invitation` |
| `entity_id` | `uuid` | no | |
| `before` | `jsonb` | sí | sin documentos completos; solo enmascarados |
| `after` | `jsonb` | sí | igual |
| `created_at` | `timestamptz(3)` | no | |

- Solo inserciones: el repositorio no expone actualizar ni borrar (architecture-review R8).
- Se escribe en la misma transacción que el cambio que describe.
- Lo consumirá `008` para el historial. Esta feature no define su presentación.

## Estados y transiciones

**Invitación** (`fund_invitations.status`):

```
pending ──accepted──▶ accepted   (solo documento invitado; alta/reactivación de membresía)
pending ──rejected──▶ rejected   (solo documento invitado)
pending ──cancelled─▶ cancelled  (solo administrador del fondo)
pending ──(expires_at vencido)─▶ expired
```

Ningún estado final vuelve a `pending`. Para reinvitar se crea una invitación nueva.

**Membresía** (`fund_members.status`):

```
(sin fila) ──aceptar invitación──▶ active
active ──retirar (admin)──▶ removed
removed ──aceptar nueva invitación──▶ active   (misma fila)
```

## Ejemplo sintético (no real)

| funds.id | name | created_by |
| --- | --- | --- |
| `11111111-…-1` | Fondo familiar | id de María |

| fund_members.user_id | roles | can_contribute | can_request_withdrawal | can_approve_withdrawal | can_view_individual_contributions | status |
| --- | --- | --- | --- | --- | --- | --- |
| id de María | `{administrator}` | false | false | true | true | active |
| id de Carlos | `{contributor}` | true | false | false | false | active |
| id de Andrea | `{beneficiary}` | false | true | false | false | active |

Los documentos de estos usuarios de prueba se crean en el seed de la fase 4 y nunca se commitean como datos reales.
