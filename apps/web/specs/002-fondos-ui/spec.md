# Especificación: Pantallas del fondo familiar

**ID de feature**: `002-fondos-ui` · **Estado**: `tasked` · **Creada**: `2026-11-28` · **Módulos/áreas afectadas**: web (fondos, aportes, retiros, historial, avisos)

## Contexto

Las features `004` a `008` de la API definen qué pasa en el fondo. Falta la
experiencia que siguen Carlos (aportante), María (administradora) y Andrea
(beneficiaria) en el documento de experiencia de usuario, en el móvil y en el escritorio.

## Objetivos

- Que cada persona haga su tarea principal sin ayuda: aportar, administrar o pedir dinero.
- Que el saldo contable y el de referencia se distingan a simple vista.

## Fuera de alcance

- Cambios en el contrato de la API: esta feature consume `004` a `008`.
- Pantallas de administración global de usuarios (ya existen en `001`).
- Pedir la cédula al registrarse: depende de la spec que añade la cédula a la cuenta (ver `004`, decisiones abiertas). El registro de `001-auth-ui` aún no la pide.
- Notificaciones fuera de la aplicación.

## User scenarios & testing

### Historia 1 — Crear un fondo e invitar (P1)

**Given** Carlos ha iniciado sesión · **When** crea "Fondo familiar" y escribe el número de cédula de María y de Andrea · **Then** ve el fondo con las invitaciones pendientes.

### Historia 2 — Aportar y ver saldos (P1)

**Given** Carlos es aportante · **When** registra 300 USD · **Then** ve el saldo contable en USD y, junto a él, el de referencia en la moneda que elija, con su fecha y la leyenda de que es estimado.

### Historia 3 — Pedir y aprobar un retiro (P1)

**Given** Andrea es beneficiaria y el fondo tiene saldo · **When** pide el equivalente a 100 USD en COP · **Then** ve el monto en COP antes de confirmar, y su solicitud aparece como pendiente.

**Given** María es administradora y hay una solicitud pendiente · **When** la abre · **Then** ve el monto, el solicitante y el saldo disponible, y puede aprobar o rechazar (con motivo).

### Historia 4 — Ver el historial y los avisos (P2)

- Un integrante ve los movimientos que su rol le permite, en orden de fecha.
- Un aviso no leído se marca al abrirlo.

## Requisitos funcionales

- **FR-001**: La lista de fondos muestra solo los fondos donde la persona es integrante.
- **FR-002**: El detalle del fondo muestra saldo contable (USD) y saldo de referencia, cada uno con su etiqueta, y la fecha de la tasa.
- **FR-003**: Ninguna pantalla presenta el saldo de referencia como dinero disponible en otra moneda.
- **FR-004**: El formulario de retiro muestra el equivalente en la moneda de entrega antes de confirmar.
- **FR-005**: Los botones de aprobar, rechazar y desembolsar aparecen solo a quien tiene el rol correspondiente.
- **FR-006**: Cada desembolso se muestra como **simulado**, con esa leyenda visible.
- **FR-007**: La fuente de tasas aparece con su atribución "Rates By Exchange Rate API" en las pantallas con conversiones.
- **FR-008**: Los errores de la API se muestran en la pantalla, con el motivo, sin enviar dos veces el mismo formulario.
- **FR-009**: El formulario de invitación pide país, tipo y número de documento. No pide correo.
- **FR-010**: La cédula de los demás integrantes se muestra enmascarada. Solo la persona titular la ve completa en su propio perfil.

## Requisitos no funcionales

- **NFR-001**: Diseño pensado primero para el móvil; funciona con teclado y lectores de pantalla.
- **NFR-002**: Los montos se muestran con la moneda y el formato local de cada persona.
- **NFR-003**: Ningún dato del fondo queda en la URL ni en almacenamiento local legible por scripts.

## Contrato HTTP

Consume las operaciones de `004-fondos-roles`, `005-tasas-cambio`, `006-aportes-saldos`, `007-retiros-aprobacion` y `008-historial-notificaciones` de la API. No añade operaciones.

## Decisiones abiertas

- Ninguna bloqueante. El diseño visual final se define en `plan.md`.

## Criterios de éxito

- **SC-001**: Las tres personas del documento completan su historia de punta a punta.
- **SC-002**: El saldo de referencia nunca se confunde con el contable en las pruebas de interfaz.
- **SC-003**: La pantalla de retiro es utilizable en un móvil de 360 px sin desplazamiento horizontal.
