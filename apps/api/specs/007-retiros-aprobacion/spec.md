# Especificación: Solicitudes de retiro, aprobación y desembolso simulado

**ID de feature**: `007-retiros-aprobacion` · **Estado**: `implemented` · **Creada**: `2026-11-28` · **Módulos/áreas afectadas**: `withdrawals` (nuevo), `funds`, `contributions`, `exchange-rates`

## Contexto

Un beneficiario necesita dinero del fondo sin pedirle una transferencia a
cada familiar. Pedir y aprobar un retiro no es lo mismo que entregar el
dinero. Esta feature separa las dos operaciones y deja claro cuándo se
descuenta el saldo.

## Objetivos

- Que un beneficiario solicite un monto en su moneda y vea cuánto recibirá.
- Que el administrador apruebe o rechace con motivo.
- Que el desembolso quede registrado como simulado, sin mover dinero real.

## Fuera de alcance

- Entrega real de dinero (el desembolso es simulado en el MVP).
- Varios aprobadores, aprobación por montos y límites preaprobados.
- Retiros recurrentes.

## User scenarios & testing

### Historia 1 — Solicitar un retiro (P1)

**Given** el fondo tiene 300 USD y Andrea es beneficiaria · **When** pide el equivalente a 100 USD en COP · **Then** ve el monto en COP con la tasa y la fecha, su solicitud queda pendiente y 100 USD quedan reservados.

- Una solicitud que supera el saldo disponible (sin contar reservas) se rechaza.
- Andrea puede cancelar su solicitud mientras esté pendiente; la reserva se libera.

### Historia 2 — Aprobar o rechazar (P1)

**Given** una solicitud pendiente · **When** María la aprueba · **Then** queda aprobada, Andrea recibe notificación y el monto en COP queda fijado con la tasa de la aprobación.

- Si María rechaza, debe escribir el motivo. La reserva se libera.
- Ningún administrador puede aprobar su propia solicitud.

### Historia 3 — Desembolsar (P1)

**Given** una solicitud aprobada · **When** se registra el desembolso · **Then** el saldo contable baja 100 USD, la solicitud pasa a `desembolsada` y queda marcada como **simulada**: no hubo transferencia.

## Requisitos funcionales

- **FR-001**: Una solicitud DEBE indicar fondo, beneficiario, monto y moneda de entrega (una de las seis).
- **FR-002**: Al crear la solicitud, el sistema DEBE calcular el equivalente en USD y en la moneda de entrega, con la tasa y la fecha usadas.
- **FR-003**: Al crear la solicitud, el sistema DEBE reservar el equivalente en USD contra el saldo contable. Si no alcanza, rechaza la solicitud.
- **FR-004**: Solo el administrador DEBE poder aprobar o rechazar. Un rechazo DEBE incluir motivo.
- **FR-005**: La aprobación DEBE fijar la tasa y el monto final en la moneda de entrega.
- **FR-006**: El desembolso DEBE ser un paso separado de la aprobación. Descuenta el saldo contable y se marca como simulado.
- **FR-007**: Los estados posibles DEBEN ser `pendiente`, `aprobada`, `rechazada`, `cancelada`, `desembolsada`. Las transiciones válidas DEBEN validarse en la API.
- **FR-008**: Solo el beneficiario de la solicitud, o el administrador, pueden verla. El beneficiario ve su estado en todo momento.
- **FR-009**: Una solicitud cancelada o rechazada NO DEBE poder desembolsarse.

## Requisitos no funcionales

- **NFR-001**: Dos solicitudes simultáneas NO DEBEN poder reservar más saldo del disponible (concurrencia).
- **NFR-002**: Cada cambio de estado queda en el historial y genera notificación (`008`).

## Entidades y reglas de negocio

- **Solicitud de retiro**: id, fondo, beneficiario, monto en USD, moneda de entrega, monto en moneda de entrega, tasa y fecha, estado, motivo de rechazo, desembolso simulado (sí/no), fecha de cada transición.
- **Reserva**: vinculada a la solicitud mientras esté `pendiente` o `aprobada`. Se libera al rechazar o cancelar, y se convierte en descuento al desembolsar.
- Saldo disponible = saldo contable − reservas activas.

## Contrato HTTP

Se define en `plan.md` y `contracts/openapi.yaml`.

## Decisiones abiertas

- **Tasa al crear vs. al aprobar.** Propongo que la tasa final sea la de aprobación, para que el monto que recibe Andrea sea el del momento en que se decide. Resuelta por el agente con certeza ≥ 80 % (`plan.md`, D1) e implementada; **pendiente de confirmación del usuario.**

## Criterios de éxito

- **SC-001**: Los cinco estados y sus transiciones se prueban con pruebas automatizadas.
- **SC-002**: Ninguna solicitud deja el saldo disponible en negativo, verificado en concurrencia.
- **SC-003**: Ninguna pantalla describe una solicitud aprobada como dinero entregado.
