# API

Índice de rutas. La fuente de verdad de cada contrato es el OpenAPI de su
feature: `apps/api/specs/<NNN-slug>/contracts/openapi.yaml`. La documentación
interactiva está en `/api/docs`.

## Convenciones

- Prefijo `/api/v1` (salud queda fuera).
- Sesión: `Authorization: Bearer <accessToken>`. Todo exige sesión salvo lo
  marcado como público.
- Errores `application/problem+json` (RFC 7807) con `X-Request-Id`.
- Colecciones: `{ data, meta }` con `page` y `limit` (máx. 100).
- Crear aportes, retiros y desembolsos exige la cabecera `Idempotency-Key` (UUID).

## Cuenta y sesión

| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/registrations` | Registrar una cuenta (público) |
| `POST` | `/sessions` | Iniciar sesión (público) |
| `GET` | `/sessions/current` | Sesión actual |
| `DELETE` | `/sessions/current` | Cerrar sesión |
| `PATCH` | `/users/:userId/profile` | Cambiar el nombre propio |
| `PUT` | `/users/:userId/password` | Cambiar la contraseña propia |
| `PUT` | `/users/:userId/document` | Registrar o corregir el documento propio |

## Usuarios (solo rol `admin`)

| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/users` | Crear |
| `GET` | `/users` | Listar (`page`, `limit`, `search`, `role`) |
| `GET` | `/users/:id` | Obtener |
| `PUT` | `/users/:id` | Reemplazar |
| `PATCH` | `/users/:id` | Actualizar |
| `DELETE` | `/users/:id` | Eliminar |

## Fondos, integrantes e invitaciones

| Método | Ruta | Descripción |
|---|---|---|
| `GET` · `POST` | `/funds` | Listar los propios · crear |
| `GET` | `/funds/:fundId` | Detalle |
| `GET` | `/funds/:fundId/members` | Integrantes |
| `PATCH` · `DELETE` | `/funds/:fundId/members/:memberId` | Cambiar roles y permisos · retirar |
| `GET` · `POST` | `/funds/:fundId/invitations` | Listar · invitar por documento |
| `GET` | `/invitations` | Mis invitaciones pendientes |
| `PATCH` | `/invitations/:invitationId` | Aceptar, rechazar o cancelar |

## Dinero (simulado)

| Método | Ruta | Descripción |
|---|---|---|
| `GET` · `POST` | `/funds/:fundId/contributions` | Aportes visibles · registrar |
| `POST` | `/funds/:fundId/contributions/:contributionId/reversals` | Anular un aporte propio |
| `GET` | `/funds/:fundId/balances` | Saldo contable y de referencia |
| `GET` · `POST` | `/funds/:fundId/withdrawals` | Solicitudes visibles · solicitar |
| `GET` · `PATCH` | `/funds/:fundId/withdrawals/:withdrawalId` | Detalle · aprobar, rechazar o cancelar |
| `POST` | `/funds/:fundId/withdrawals/:withdrawalId/disbursements` | Registrar desembolso |
| `GET` | `/exchange-rates` | Tasas vigentes |
| `GET` | `/conversions` | Convertir un monto |

## Historial y avisos

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/funds/:fundId/movements` | Historial filtrado por permisos |
| `GET` | `/notifications` | Mis avisos |
| `GET` | `/notifications/unread-count` | Avisos sin leer |
| `PATCH` | `/notifications/:notificationId` | Marcar como leído |

## Salud (públicas, sin prefijo)

`GET /health`, `GET /health/live`, `GET /health/ready`.

La web solo reenvía parte de estas rutas: ver
[`proxy.ts`](../apps/web/server/utils/proxy.ts).
