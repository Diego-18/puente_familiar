# Especificación: Pantallas del fondo familiar

**ID de feature**: `002-fondos-ui` · **Estado**: `implemented` · **Creada**: `2026-11-28` · **Revisada**: `2026-11-29` · **Módulos/áreas afectadas**: web (fondos, aportes, retiros, historial, avisos)

## Contexto

Las features `004` a `008` de la API definen qué pasa en el fondo. Falta la
experiencia de quien aporta, quien administra y quien recibe dinero, en el móvil y
en el escritorio. Revisión del 2026-11-29: el usuario pidió que sea lo más simple
e intuitiva posible, así que se reduce a cuatro pantallas.

## Objetivos

- Que cada persona haga su tarea principal sin ayuda y sin cambiar de pantalla.
- Que el saldo contable y el de referencia se distingan a simple vista.

## Las cuatro pantallas

| Pantalla | Contenido |
| --- | --- |
| Inicio | Invitaciones por responder, mis fondos y crear un fondo |
| Fondo | Saldo, aportar, pedir dinero, solicitudes y movimientos |
| Integrantes | Quién está, invitar por documento, roles |
| Avisos | Notificaciones |

## Fuera de alcance

- Cambios en la API fuera de `010-nombres-visibles`.
- Ajuste fino de permisos: cada rol trae los suyos (`004`).
- Anular aportes (`006`) y filtrar movimientos (`008`).
- Administración global de usuarios.
- Notificaciones fuera de la aplicación.

## User scenarios & testing

### Historia 1 — Crear un fondo e invitar (P1)

**Given** una sesión con documento registrado · **When** creo "Fondo familiar" e invito a dos familiares por su documento · **Then** veo las invitaciones pendientes.

**Given** una invitación a mi documento · **When** entro al inicio · **Then** veo el nombre del fondo y puedo aceptar o rechazar.

### Historia 2 — Aportar y ver saldos (P1)

**Given** que puedo aportar · **When** registro 300 USD · **Then** veo el saldo contable en USD y, debajo, el de referencia en la moneda que elija, con su fecha y la leyenda de que es estimado.

### Historia 3 — Pedir y aprobar un retiro (P1)

**Given** que puedo pedir dinero y el fondo tiene saldo · **When** pido 100 USD para recibir en COP · **Then** veo el equivalente en COP antes de confirmar, y mi solicitud queda pendiente.

**Given** que puedo aprobar y hay una solicitud pendiente de otra persona · **When** entro al fondo · **Then** veo monto, solicitante y saldo, y puedo aprobar o rechazar (con motivo), y después registrar la entrega.

### Historia 4 — Ver el historial y los avisos (P2)

- Un integrante ve los movimientos que su rol le permite, del más reciente al más antiguo.
- Un aviso no leído se marca al abrirlo.

## Requisitos funcionales

- **FR-001**: La lista de fondos muestra solo los fondos donde la persona es integrante.
- **FR-002**: El fondo muestra saldo contable (USD) y saldo de referencia, cada uno con su etiqueta, y la fecha de la tasa.
- **FR-003**: Ninguna pantalla presenta el saldo de referencia como dinero disponible en otra moneda.
- **FR-004**: El formulario de retiro muestra el equivalente en la moneda de entrega antes de confirmar.
- **FR-005**: Aprobar, rechazar y entregar aparecen solo a quien puede aprobar y no sea quien pidió; cancelar, solo a quien pidió.
- **FR-006**: Cada entrega se muestra como **simulada**, con esa leyenda visible.
- **FR-007**: Las pantallas con conversiones muestran la atribución de la fuente de tasas que devuelve la API.
- **FR-008**: Los errores se muestran en pantalla con el motivo, y un mismo envío no se registra dos veces.
- **FR-009**: El formulario de invitación pide país, tipo y número de documento. No pide correo.
- **FR-010**: Los documentos se muestran siempre enmascarados (la API nunca devuelve el número completo, `009`).
- **FR-011**: Las invitaciones pendientes se ven en el inicio con el nombre del fondo y se pueden aceptar o rechazar.
- **FR-012**: Las personas se identifican por su nombre; quien ya no integra el fondo aparece como "Ex integrante".
- **FR-013**: Cada persona ve solo las acciones que puede hacer.

## Requisitos no funcionales

- **NFR-001**: Diseño pensado primero para el móvil; funciona con teclado y lectores de pantalla.
- **NFR-002**: Los montos se muestran con la moneda y el formato local de cada persona.
- **NFR-003**: Ningún nombre, monto ni documento queda en la URL ni en almacenamiento local legible por scripts. La URL solo lleva identificadores opacos.

## Contrato HTTP

Consume `004-fondos-roles`, `005-tasas-cambio`, `006-aportes-saldos`, `007-retiros-aprobacion`, `008-historial-notificaciones` y `010-nombres-visibles`. No añade operaciones.

## Criterios de éxito

- **SC-001**: Las tres personas completan su historia de punta a punta.
- **SC-002**: El saldo de referencia siempre lleva la leyenda de estimado.
- **SC-003**: Las cuatro pantallas se usan a 360 px sin desplazamiento horizontal.
