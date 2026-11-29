# Especificación: Pantallas de registro e inicio de sesión

**ID de feature**: `001-auth-ui` · **Estado**: `implemented` · **Creada**: `2026-11-28` · **Módulos/áreas afectadas**: web (nuevo)

## Contexto

La API ya permite crear cuentas y abrir sesiones, pero no hay interfaz para usarlas.

## Objetivos

- Registrarse, iniciar y cerrar sesión desde el navegador.

## Fuera de alcance

- Gestión de usuarios para administradores, recuperación de contraseña y módulos de fondos.

## User scenarios & testing

- **H1 Registro**: con nombre, correo y contraseña válidos, la cuenta se crea, la sesión se abre y veo el inicio. Con un correo ya usado o datos inválidos veo el motivo.
- **H2 Inicio de sesión**: con credenciales correctas veo el inicio; si fallan, un mensaje genérico.
- **H3 Cierre**: al salir vuelvo al inicio de sesión.
- **H4 Acceso**: sin sesión cualquier página privada lleva al inicio de sesión; con sesión, registro y login llevan al inicio.

## Requisitos funcionales

- **FR-001**: Registro con nombre, correo y contraseña (8 a 128), seguido de sesión abierta.
- **FR-002**: Inicio de sesión con correo y contraseña.
- **FR-003**: El inicio muestra nombre, correo y rol, y permite cerrar sesión.
- **FR-004**: Redirecciones según haya sesión o no.
- **FR-005**: Los errores se muestran en pantalla y no se envía dos veces el mismo formulario.

## Requisitos no funcionales

- **NFR-001**: La credencial de sesión no es legible por scripts del navegador ni aparece en la URL.
- **NFR-002**: Formularios utilizables con teclado y en móvil.

## Contrato HTTP

Consume [`002-auth`](../../../api/specs/002-auth/contracts/openapi.yaml). No añade operaciones a la API.

## Criterios de éxito

- **SC-001**: Comprobación de tipos y compilación en verde.
- **SC-002**: Las cuatro historias funcionan de extremo a extremo.
