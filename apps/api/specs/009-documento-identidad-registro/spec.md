# Especificación: Documento de identidad en el registro de cuentas

**ID de feature**: `009-documento-identidad-registro` · **Estado**: `implemented` · **Creada**: `2026-11-28` · **Módulos/áreas afectadas**: `auth`, `users`, `common` (validación y enmascarado)

## Contexto

Los fondos familiares (`004`) identifican a las personas por su documento de
identidad, no por su correo, porque el correo se reemplaza con facilidad.
Hoy el registro (`002-auth`) solo pide nombre, correo y contraseña, así que
ninguna cuenta tiene documento y nadie puede ser invitado a un fondo. Esta
feature añade el documento al registro y define cómo tratan las cuentas que
ya existen.

El correo sigue siendo el identificador para iniciar sesión. El documento
no sustituye a la autenticación: sirve para identificar a la persona dentro
de un fondo.

## Objetivos

- Que cada cuenta nueva se registre con país, tipo y número de documento.
- Que un documento no pueda asociarse a dos cuentas.
- Que los documentos se guarden y se muestren con el mínimo de exposición.

## Fuera de alcance

- Verificar el documento contra un registro oficial (queda para después del MVP).
- Cambiar el inicio de sesión: sigue siendo correo y contraseña.
- Las pantallas del registro. Se especifican al actualizar `001-auth-ui`.

## User scenarios & testing

### Historia 1 — Registrarme con mi documento (P1)

**Given** que no tengo cuenta · **When** me registro con nombre, correo, contraseña, país (Colombia), tipo (cédula de ciudadanía) y número · **Then** la cuenta se crea con esos datos y la sesión queda abierta.

- Si el número no tiene el formato del tipo elegido, el registro se rechaza con el motivo.
- Si el mismo país, tipo y número ya están registrados, el registro se rechaza.
- Si el registro falla después de crear la cuenta, no queda una cuenta sin documento (se revierte).

### Historia 2 — Cuenta existente sin documento (P1)

**Given** una cuenta creada antes de esta feature · **When** su titular inicia sesión · **Then** puede usar la aplicación, pero no puede ser invitada a un fondo ni aceptar invitaciones hasta registrar su documento.

- El titular registra su documento desde su perfil. La misma regla de unicidad aplica.

### Historia 3 — Proteger mi documento (P1)

- Ninguna respuesta de la API muestra el número completo a otra persona. Solo se muestran los últimos cuatro caracteres.
- El número nunca aparece en URLs, en logs ni en mensajes de error.

## Requisitos funcionales

- **FR-001**: El registro DEBE pedir país emisor, tipo de documento y número, además de nombre, correo y contraseña.
- **FR-002**: El tipo de documento DEBE ser uno de los admitidos para el país elegido. El catálogo inicial es: Colombia (cédula de ciudadanía, cédula de extranjería, pasaporte), Argentina (DNI, pasaporte), México (CURP, pasaporte), Brasil (CPF, pasaporte), Venezuela (cédula de identidad, pasaporte). El catálogo completo y su formato se fijan en `plan.md`.
- **FR-003**: El número DEBE validarse contra el formato del tipo elegido. Los espacios, puntos y guiones se normalizan antes de validar y de guardar.
- **FR-004**: La combinación país + tipo + número DEBE ser única. Dos cuentas no pueden compartir un mismo documento.
- **FR-005**: Si el documento ya está registrado, el registro DEBE rechazarse con un mensaje genérico ("no se pudo completar el registro") que no revele si el documento existe ni a quién pertenece. El tipo o formato inválido sí explica el motivo (ver "Decisiones cerradas").
- **FR-006**: Una cuenta sin documento DEBE poder iniciar sesión y usar la aplicación, pero NO DEBE poder ser invitada a un fondo ni aceptar invitaciones.
- **FR-007**: El titular DEBE poder registrar su documento desde su perfil si su cuenta no tiene uno. Una vez registrado, DEBE poder corregirlo solo si el documento no está en uso: ni como membresía activa de un fondo ni como invitación pendiente (`004`). Si lo está, la corrección se rechaza.
- **FR-008**: Las respuestas de la API DEBEN mostrar el documento enmascarado (solo los últimos cuatro caracteres), salvo a la propia persona titular.
- **FR-009**: El documento NO DEBE aparecer en URLs, en logs ni en mensajes de error.
- **FR-010**: Si el alta de la cuenta falla después de guardar el documento, la operación DEBE revertirse por completo.
- **FR-011**: El alta de usuarios por administrador (`POST /users`, `001-users-crud`) NO exige documento. Las cuentas creadas así quedan marcadas como "sin documento" y siguen las reglas de FR-006 hasta que su titular lo registre.

## Requisitos no funcionales

- **NFR-001**: El documento se guarda en la base de datos, nunca en el almacenamiento del navegador.
- **NFR-002**: La restricción de unicidad se garantiza en la base de datos, no solo en la aplicación. Dos registros simultáneos con el mismo documento: uno se crea y el otro recibe el rechazo.
- **NFR-003**: Las pruebas automatizadas no dependen de infraestructura externa.

## Entidades y reglas de negocio

- **Documento de identidad** (campos de la cuenta): `país` (código ISO 3166-1 alfa-2), `tipo` (del catálogo del país), `número` (normalizado), `fecha de registro`.
- Cada cuenta tiene **un solo** documento en esta versión.
- El inicio de sesión no cambia: sigue siendo correo y contraseña.

## Contrato HTTP

Se modifica `POST /api/v1/registrations`: se añaden `country`, `documentType` y `documentNumber` como campos obligatorios. Se añade `PUT /api/v1/users/{userId}/document`, solo para la propia persona titular, para cuentas sin documento o con corrección permitida (FR-007). Ambos se definen en `plan.md` y `contracts/openapi.yaml`.

## Decisiones cerradas

- **Documento duplicado.** Mensaje genérico, sin revelar si el documento existe (FR-005). Confirmado por el usuario (2026-11-28).
- **Alta por administrador sin documento.** Se permite; la cuenta queda marcada "sin documento" (FR-011). Confirmado por el usuario (2026-11-28).
- **Documentos de otros países.** El catálogo inicial cubre los países de la hackathon. Agregar un país nuevo es un cambio de catálogo, no de código.

- **Motivo del rechazo.** Un tipo no admitido para el país o un número con formato inválido se rechaza explicando el motivo, sin repetir el número. El mensaje genérico se reserva para el documento ya registrado. Confirmado por el usuario (2026-11-28).
- **Sesión tras el registro.** `POST /registrations` sigue devolviendo la cuenta; la persona queda con la sesión abierta porque el cliente la abre con `POST /sessions`, como en `002-auth`. Confirmado por el usuario (2026-11-28).

## Criterios de éxito

- **SC-001**: Una cuenta nueva se registra con país, tipo y número, y su número aparece enmascarado en las respuestas.
- **SC-002**: Dos registros simultáneos con el mismo documento: uno se crea y el otro se rechaza, verificado en pruebas de concurrencia.
- **SC-003**: Una cuenta sin documento no puede ser invitada a un fondo.
