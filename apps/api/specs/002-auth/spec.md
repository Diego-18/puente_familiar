# Especificación: Registro e inicio de sesión

**ID de feature**: `002-auth` · **Estado**: `in-progress` · **Creada**: `2026-11-28` · **Módulos/áreas afectadas**: `auth` (nuevo), `users`, `common`

## Contexto

Hoy cualquiera puede listar, crear, modificar y borrar usuarios, incluso crear
administradores. Antes de manejar dinero, el sistema necesita saber quién hace
cada petición y limitar lo que puede hacer.

## Objetivos

- Que una persona cree su propia cuenta (registro abierto) e inicie sesión.
- Que la gestión de usuarios quede reservada a administradores.

## Fuera de alcance

- Pantallas de registro y login (el frontend aún no tiene código; irá en una spec de web).
- Recuperación o cambio de contraseña, verificación de correo, segundo factor y acceso con terceros.
- Persistencia permanente: cuentas y sesiones se pierden al reiniciar.
- Permisos por familia (`002` solo distingue `admin` y `member`).

## User scenarios & testing

### Historia 1 — Registrarme (P1)

**Given** que el correo no existe · **When** envío correo, nombre y contraseña ·
**Then** se crea mi cuenta con rol `member`.

- Correo ya usado → `409`.
- Contraseña de menos de 8 o más de 128 caracteres → `422`.
- Intentar elegir el rol → `422`.

### Historia 2 — Iniciar sesión (P1)

**Given** una cuenta existente · **When** envío correo y contraseña correctos ·
**Then** recibo una credencial de sesión con su fecha de expiración.

- Correo inexistente y contraseña errónea → `401` con el mismo mensaje.
- Más de 10 intentos por minuto desde el mismo origen → `429`.

### Historia 3 — Usar y cerrar mi sesión (P1)

- Con sesión válida consulto quién soy → `200`.
- Cierro sesión → `204`; reutilizar la credencial → `401`.
- Credencial ausente, desconocida o expirada → `401`.

### Historia 4 — Proteger la gestión de usuarios (P1)

- Sin sesión, cualquier operación de `/users` → `401`.
- Con rol `member` → `403`.
- Con rol `admin` → comportamiento de `001-users-crud`.
- Un cambio de rol o un borrado de cuenta surte efecto en la siguiente petición.

## Requisitos funcionales

- **FR-001**: El sistema DEBE permitir el registro abierto y asignar siempre `member`.
- **FR-002**: El sistema DEBE rechazar correos duplicados, sin distinguir mayúsculas.
- **FR-003**: El sistema DEBE exigir contraseñas de 8 a 128 caracteres, sin reglas de composición ni recorte.
- **FR-004**: El sistema DEBE emitir una sesión con expiración ante credenciales correctas.
- **FR-005**: El sistema DEBE responder igual ante correo inexistente y contraseña errónea.
- **FR-006**: El sistema DEBE permitir consultar y revocar la sesión actual.
- **FR-007**: El sistema DEBE exigir sesión en todo lo que no sea público (registro, login y salud).
- **FR-008**: El sistema DEBE reservar `/users` al rol `admin`.
- **FR-009**: El sistema DEBE poder crear un administrador inicial desde la configuración, sin valores por defecto.
- **FR-010**: El sistema DEBE limitar registro y login a 10 peticiones por minuto y origen.

## Requisitos no funcionales

- **NFR-001**: Las contraseñas se guardan solo como hash lento con sal; nunca aparecen en respuestas ni logs.
- **NFR-002**: Las credenciales de sesión son impredecibles y no se guardan en claro.

## Contrato HTTP

[`contracts/openapi.yaml`](./contracts/openapi.yaml). **Rompe** el contrato de
`001-users-crud`: sus endpoints pasan a requerir sesión de administrador.

## Entidades y reglas de negocio

- **Cuenta**: un `User` con una contraseña asociada. Los usuarios creados por un
  administrador mediante `/users` no tienen contraseña y no pueden iniciar sesión.
- **Sesión**: pertenece a un usuario, expira y puede revocarse.

## Decisiones cerradas

- Registro abierto: decisión del usuario (2026-11-28).
- Longitud mínima de 8: OWASP ASVS (mínimo 8; recomienda 15).
- `/users` solo para `admin`: mínimo privilegio (OWASP Authorization Cheat Sheet).
- El `409` en registro revela que un correo existe; se acepta por claridad y se
  mitiga con el límite de peticiones.

## Criterios de éxito

- **SC-001**: Cada requisito funcional tiene al menos una prueba automatizada.
- **SC-002**: `npm run test:all` finaliza en verde.
