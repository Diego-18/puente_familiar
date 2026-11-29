# Especificación: Rediseño visual tipo billetera

**ID de feature**: `004-rediseno-visual` · **Estado**: `implemented` · **Creada**: `2026-11-29` · **Módulos/áreas afectadas**: web (todas las pantallas)

## Contexto

El usuario considera que el diseño de `002` es deficiente y pide mejorarlo tomando
como referencia la billetera Belo.

## Objetivos

- Que la aplicación se perciba como una billetera: el saldo manda y las acciones principales están a un toque.
- Que cada estado se reconozca de un vistazo.

## Fuera de alcance

- Logo, nombre, lemas, ilustraciones o cualquier activo de Belo u otra marca.
- Cambios de comportamiento, de contrato o de permisos.

## Requisitos funcionales

- **FR-001**: El saldo del fondo DEBE ser el elemento más destacado de su pantalla, siempre con la leyenda de estimado en la referencia (`002`, FR-003).
- **FR-002**: Aportar, pedir dinero e integrantes DEBEN verse como accesos rápidos; los formularios se abren en un panel sobre la pantalla que se cierra con botón o tecla Escape.
- **FR-003**: La navegación principal (inicio y avisos) DEBE estar al alcance del pulgar.
- **FR-004**: Personas, estados de solicitud y movimientos DEBEN distinguirse con avatar, color e icono, sin depender solo del color.
- **FR-005**: Se conservan todas las historias de `002` y `003`.

## Requisitos no funcionales

- **NFR-001**: Utilizable a 360 px sin desplazamiento horizontal, con teclado, en tema claro y oscuro.
- **NFR-002**: Se respeta la preferencia de reducir animaciones.

## Criterios de éxito

- **SC-001**: Verificación en navegador a 360 px y escritorio, claro y oscuro.
