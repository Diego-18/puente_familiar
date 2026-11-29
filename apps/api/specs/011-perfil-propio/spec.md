# Especificación: Editar el perfil propio

**ID de feature**: `011-perfil-propio` · **Estado**: `implemented` · **Creada**: `2026-11-29` · **Módulos/áreas afectadas**: `auth`, `users`

## Contexto

Quien tiene una sesión abierta no puede corregir su nombre ni cambiar su contraseña:
las operaciones de usuarios son solo para administradores (`002`).

## Objetivos

- Que cada persona cambie su propio nombre y contraseña sin ayuda de un administrador.

## Fuera de alcance

- Cambiar el correo: es la identidad de acceso y no hay verificación del nuevo (decisión del usuario, 2026-11-29).
- Cambiar el rol. Recuperar una contraseña olvidada.
- El documento ya se cambia con `009`.

## User scenarios & testing

### Historia 1 — Corregir mi nombre (P1)

**Given** una sesión abierta · **When** guardo un nombre de 2 a 100 caracteres · **Then** `200` con mi cuenta actualizada, y mi familia ve el nombre nuevo.

- Sobre la cuenta de otra persona: `403`. Sin sesión: `401`.

### Historia 2 — Cambiar mi contraseña (P1)

**Given** una sesión abierta · **When** envío la contraseña actual y una nueva válida · **Then** `204`; entro con la nueva y ya no con la anterior.

- Contraseña actual incorrecta: `422` señalando el campo, sin cambiar nada.
- Mis otras sesiones se cierran; la actual sigue abierta.

## Requisitos funcionales

- **FR-001**: La persona DEBE poder cambiar solo su propio nombre.
- **FR-002**: Esa operación NO DEBE permitir cambiar correo, rol ni otros datos.
- **FR-003**: La persona DEBE poder cambiar solo su propia contraseña, demostrando la actual.
- **FR-004**: Una contraseña actual incorrecta DEBE responder `422` y no cerrar la sesión.
- **FR-005**: Al cambiar la contraseña DEBEN cerrarse las demás sesiones de la cuenta.
- **FR-006**: La contraseña nueva cumple las mismas reglas que en el registro (8 a 128).

## Requisitos no funcionales

- **NFR-001**: Las contraseñas no se devuelven ni se registran; se guarda solo el hash.
- **NFR-002**: El cambio de contraseña lleva el límite de intentos del inicio de sesión.

## Contrato HTTP

[`contracts/openapi.yaml`](contracts/openapi.yaml). Operaciones nuevas; no rompe ninguna.

## Criterios de éxito

- **SC-001**: Cada operación tiene E2E de éxito y de error.

## Decisiones

- **Cerrar las demás sesiones**: decidido por el agente (certeza ≥ 80 %), según OWASP Session Management: invalidar sesiones al cambiar la credencial.
