# Plan de implementación: Historial de movimientos y notificaciones

**ID de feature**: `008-historial-notificaciones` · **Spec**: [`spec.md`](spec.md) · **Fecha**: `2026-11-28`

## Contexto técnico

- NestJS 11 + Express 5, Prisma 7 con puertos de repositorio.
- Depende de `004` (`audit_events`), `006` (`ledger_entries`) y `007` (transiciones de retiros).
- Módulos nuevos: `ledger` (lectura del historial) y `notifications` (avisos).

## Constitution check

| Principio | Estado | Justificación |
| --- | --- | --- |
| I. SDD | ✅ | Spec validada; el plan precede a las tareas. |
| II. REST | ✅ | `movements` y `notifications` como recursos; `PATCH` para marcar como leído. |
| III. Contratos | ✅ | `contracts/openapi.yaml` antes del controlador. |
| IV. Seguridad | ✅ | Historial filtrado por permisos en el servidor (FR-005); avisos solo para su destinatario. |
| V. Calidad | ✅ | Pruebas por FR; E2E por endpoint. |

## Investigación / decisiones

- **D1. El historial es una vista de lectura**: no tiene tabla propia. Combina `audit_events` (`004`, `006`, `007`) y `ledger_entries` (`006`, `007`), ordenados por fecha. Alternativa rechazada: una tabla de historial duplicada, que crearía dos fuentes de verdad.
- **D2. Solo lectura**: el puerto no expone actualización ni borrado (FR-003).
- **D3. Avisos después de confirmar**: el aviso se crea tras confirmar la operación principal, en un bloque que captura sus errores y los registra sin propagarlos (NFR-001). Alternativa rechazada: crearlo en la misma transacción, que haría fallar la operación si el aviso falla. Limitación aceptada: un aviso se pierde si el proceso se cae entre la confirmación y el aviso; se documenta en riesgos.
- **D4. Filtrado por permisos** (FR-005): un integrante ve sus movimientos; los de otros solo con `canViewIndividualContributions` o como administrador.
- **D5. Mapeo de tipos**: `fund.created`, `member.roles_changed`, `invitation.accepted`, `contribution.created`, `contribution.reversed`, `withdrawal.requested`, `withdrawal.approved`, `withdrawal.rejected`, `withdrawal.cancelled`, `withdrawal.disbursed`.

## Modelo de datos

Tabla `notifications`:

| Campo | Tipo | Nulo | Notas |
| --- | --- | --- | --- |
| `id` | `uuid` | no | PK |
| `recipient_user_id` | `uuid` | no | FK → `users` |
| `fund_id` | `uuid` | sí | FK → `funds` |
| `type` | `text` | no | uno de los tipos de D5 |
| `message` | `varchar(280)` | no | texto de plantilla fija, sin documentos |
| `read_at` | `timestamptz(3)` | sí | nulo = no leído |
| `created_at` | `timestamptz(3)` | no | |

- Índice: `(recipient_user_id, read_at, created_at DESC)`.
- No hay tabla de historial: se consultan `audit_events` y `ledger_entries`.

## Contratos

- HTTP: [`contracts/openapi.yaml`](contracts/openapi.yaml): `movements` (lectura) y `notifications` (lectura y marcado).
- Eventos: ninguno nuevo; `008` consume lo que ya escriben `004`, `006` y `007`.

## Impacto en módulos existentes

- Ninguno escribe en `audit_events` ni en `ledger_entries`; solo los lee.
- `004`, `006` y `007` llaman a `NotificationsService.notify(...)` después de confirmar. Es el único cambio en sus servicios.

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
| --- | --- | --- | --- |
| R1. Aviso perdido si el proceso se cae tras confirmar | Baja | Bajo | Aceptado para el MVP; el historial sigue completo porque se lee de la fuente de verdad. |
| R2. Historial lento con muchos movimientos | Media | Medio | Índices por fondo y fecha; paginación obligatoria (NFR-002). |
| R3. Mensajes con datos sensibles | Media | Alto | Plantillas fijas que no incluyen documentos. |

## Estructura de archivos

```
apps/api/src/modules/ledger/
├── movements.controller.ts          # GET /funds/:fundId/movements
├── movements.service.ts             # combina audit_events y ledger_entries (D1, D4)
├── movements.repository.ts          # puerto de solo lectura
├── prisma-movements.repository.ts
└── __tests__/
apps/api/src/modules/notifications/
├── notifications.module.ts
├── notifications.controller.ts      # GET /notifications, GET /notifications/unread-count, PATCH /notifications/:id
├── notifications.service.ts         # notify() con captura de errores (D3)
├── notifications.repository.ts
├── prisma-notifications.repository.ts
├── in-memory-notifications.repository.ts
├── dto/
└── __tests__/
apps/api/prisma/migrations/<ts>_notifications/migration.sql
```

## Fases de implementación

1. Contrato y tabla `notifications`.
2. Núcleo: historial con filtros y permisos; avisos con captura de errores; pruebas primero.
3. HTTP: controladores, DTOs y E2E con caso de error.
4. Integración: llamadas `notify` en `004`, `006` y `007`; `npm run test:all`.

## Complexity tracking

| Violación | Por qué se necesita | Alternativa rechazada | Validada por |
| --- | --- | --- | --- |
| Ninguna | — | — | — |

## Verificación

- Un aporte, una solicitud aprobada y un desembolso aparecen en orden de fecha.
- Un integrante sin permiso no ve los aportes de otros.
- Un fallo al crear un aviso no revierte la operación principal.
- Marcar como leído baja el contador de no leídos.
- `npm run test:all` en verde.
