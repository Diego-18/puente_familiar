# Especificación: Documento de identidad en el registro (web)

**ID de feature**: `003-registro-documento-ui` · **Estado**: `implemented` · **Creada**: `2026-11-28` · **Módulos/áreas afectadas**: web (`pages/registro.vue`, `services/auth.ts`, inicio)

## Contexto

La API exige país, tipo y número de documento para registrar una cuenta (`009`).
El formulario actual (`001-auth-ui`) solo pide nombre, correo y contraseña, así que
dejaría de funcionar al desplegar `009`. Esta feature lo adapta y da un camino a las
cuentas que ya existen.

## Objetivos

- Que el registro pida país, tipo y número de documento sin confundir a la persona.
- Que las cuentas sin documento vean cómo completarlo.

## Fuera de alcance

- Verificar el documento contra un registro oficial.
- Cambiar el inicio de sesión.

## User scenarios & testing

### Historia 1 — Registrarme con mi documento (P1)

**Given** que estoy en el registro · **When** elijo Colombia, cédula de ciudadanía, escribo el número y completo los demás campos · **Then** la cuenta se crea y entro a la aplicación.

- Si elijo un tipo que no existe en el país, el campo no me deja elegirlo.
- Si el documento ya está registrado, veo "no se pudo completar el registro", sin más detalle.

### Historia 2 — Completar el documento después (P2)

**Given** una cuenta creada antes de esta versión · **When** entro a la aplicación · **Then** veo un aviso para registrar mi documento y puedo hacerlo desde mi perfil.

## Requisitos funcionales

- **FR-001**: El formulario de registro DEBE pedir país, tipo de documento y número, además de nombre, correo y contraseña.
- **FR-002**: Los tipos de documento DEBEN filtrarse según el país elegido.
- **FR-003**: El número DEBE normalizarse (sin espacios, puntos ni guiones) antes de enviarse.
- **FR-004**: El mensaje ante documento duplicado DEBE ser genérico, igual que el de la API (`009`, FR-005).
- **FR-005**: Una cuenta sin documento DEBE ver un aviso con la acción "Registrar documento", que usa `PUT /users/{userId}/document`.
- **FR-006**: El formulario NO DEBE reenviarse con doble clic (reutiliza `useSubmit`).
- **FR-007**: El documento NO DEBE quedar en la URL ni en `localStorage`.

## Requisitos no funcionales

- **NFR-001**: Formulario utilizable con teclado y en móvil de 360 px.

## Contrato HTTP

Consume `POST /api/v1/registrations` y `PUT /api/v1/users/{userId}/document` de [`009`](../../../api/specs/009-documento-identidad-registro/contracts/openapi.yaml).

## Decisiones abiertas

- Ninguna.

## Criterios de éxito

- **SC-001**: Una persona nueva se registra con documento en menos de un minuto.
- **SC-002**: Una cuenta sin documento completa su registro desde el aviso.
