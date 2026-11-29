# Especificación: Mi perfil

**ID de feature**: `005-perfil-ui` · **Estado**: `implemented` · **Creada**: `2026-11-29` · **Módulos/áreas afectadas**: web (perfil, navegación)

## Contexto

Quien tiene la sesión abierta no tiene dónde ver ni cambiar sus datos.

## Objetivos

- Ver mis datos y cambiar mi nombre y mi contraseña en una sola pantalla.

## Fuera de alcance

- Cambiar el correo o el rol, y recuperar contraseñas olvidadas.

## User scenarios & testing

- **Given** una sesión abierta · **When** toco «Perfil» · **Then** veo mi nombre, correo y documento enmascarado.
- **When** guardo un nombre nuevo · **Then** se confirma y se ve en la aplicación.
- **When** cambio la contraseña con la actual correcta · **Then** se confirma y sigo dentro.
- **When** la actual es incorrecta o la repetición no coincide · **Then** veo el motivo y nada cambia.

## Requisitos funcionales

- **FR-001**: «Perfil» DEBE estar en la navegación principal.
- **FR-002**: El correo se muestra sin posibilidad de edición.
- **FR-003**: El nombre se edita y se refleja sin cerrar sesión.
- **FR-004**: La contraseña pide la actual, la nueva y su repetición; los campos se vacían al terminar.
- **FR-005**: Se avisa de que cambiarla cierra las sesiones en otros dispositivos.
- **FR-006**: El documento se muestra enmascarado con acceso a su pantalla (`003`).

## Requisitos no funcionales

- **NFR-001**: Utilizable a 360 px; las contraseñas no quedan en la URL ni en almacenamiento local.

## Contrato HTTP

Consume `011-perfil-propio` y `009`.

## Criterios de éxito

- **SC-001**: Nombre y contraseña se cambian en el navegador y se entra con la nueva.
