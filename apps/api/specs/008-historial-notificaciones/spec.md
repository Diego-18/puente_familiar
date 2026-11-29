# Especificación: Historial de movimientos y notificaciones

**ID de feature**: `008-historial-notificaciones` · **Estado**: `implemented` · **Creada**: `2026-11-28` · **Módulos/áreas afectadas**: `ledger` (nuevo), `notifications` (nuevo), `funds`, `contributions`, `withdrawals`

## Contexto

La administradora necesita un registro centralizado para evitar conflictos
familiares, y cada integrante necesita enterarse cuando algo le afecta. Hoy
los pedidos se coordinan por mensajes sueltos.

## Objetivos

- Un historial único y trazable de todo lo que pasa en el fondo.
- Avisos en la aplicación para las personas afectadas por cada movimiento.

## Fuera de alcance

- Notificaciones por WhatsApp, SMS o correo: son deseables, pero el MVP solo usa avisos dentro de la aplicación.
- Exportar a PDF o Excel.
- Edición o borrado de movimientos: el historial es de solo lectura.

## User scenarios & testing

### Historia 1 — Revisar el historial (P1)

**Given** un fondo con aportes, una solicitud aprobada y un desembolso · **When** María abre el historial · **Then** ve cada movimiento en orden de fecha, con quién lo hizo y cuánto.

- Andrea ve solo los movimientos que su rol le permite ver.

### Historia 2 — Recibir avisos (P1)

**Given** Andrea tiene una solicitud pendiente · **When** María la aprueba · **Then** Andrea recibe un aviso con el estado nuevo y lo marca como leído al abrirlo.

## Requisitos funcionales

- **FR-001**: Cada aporte, anulación, solicitud, cambio de estado, desembolso, invitación y cambio de rol DEBE generar un movimiento en el historial.
- **FR-002**: Un movimiento DEBE guardar tipo, actor, fecha y hora, fondo y referencia al objeto afectado.
- **FR-003**: El historial NO DEBE editarse ni borrarse.
- **FR-004**: El historial DEBE poder filtrarse por tipo y rango de fechas, con paginación `page`/`limit`.
- **FR-005**: Los movimientos visibles DEBEN respetar los permisos del rol (`004`).
- **FR-006**: Cada evento relevante DEBE generar un aviso para las personas afectadas: administradora ante solicitudes nuevas, beneficiario ante cambios de estado de su solicitud, integrante ante su invitación o cambio de rol.
- **FR-007**: Los avisos DEBEN poder marcarse como leídos, y su número sin leer DEBE poder consultarse.

## Requisitos no funcionales

- **NFR-001**: Un fallo al crear un aviso NO DEBE impedir la operación principal.
- **NFR-002**: El historial se consulta en menos de dos segundos con 1.000 movimientos por fondo.

## Entidades y reglas de negocio

- **Movimiento**: id, fondo, tipo, actor, fecha y hora, referencia (aporte, solicitud, membresía o invitación), resumen de montos.
- **Aviso**: id, destinatario, fondo, tipo, mensaje, fecha, estado (`no leído` o `leído`).

## Contrato HTTP

Se define en `plan.md` y `contracts/openapi.yaml`.

## Decisiones abiertas

- Ninguna bloqueante.

## Criterios de éxito

- **SC-001**: Todas las operaciones de `004` a `007` generan movimiento, verificado con pruebas automatizadas.
- **SC-002**: Ningún integrante ve movimientos fuera de su rol.
- **SC-003**: Un aviso aparece en la aplicación tras la operación que lo origina.
