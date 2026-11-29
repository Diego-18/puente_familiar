# Especificación: Nombres visibles en integrantes e invitaciones

**ID de feature**: `010-nombres-visibles` · **Estado**: `implemented` · **Creada**: `2026-11-29` · **Módulos/áreas afectadas**: `funds`

## Contexto

La lista de integrantes identifica a cada persona solo con su documento enmascarado,
y quien recibe una invitación no sabe a qué fondo lo invitan. Con eso no se puede
construir una interfaz que la familia entienda sin ayuda (web `002`).

## Objetivos

- Que cada integrante reconozca a los demás por su nombre.
- Que la persona invitada sepa a qué fondo la invitan antes de responder.

## Fuera de alcance

- Mostrar el nombre de la persona invitada a quien invita: revelaría si un documento tiene cuenta (`009`, FR-005).
- Mostrar correo o documento completo.
- Nombres de integrantes ya retirados.

## User scenarios & testing

### Historia 1 — Reconocer a mi familia (P1)

**Given** un fondo con dos integrantes · **When** uno consulta la lista · **Then** cada elemento trae el nombre de la cuenta.

- Quien no pertenece al fondo sigue recibiendo `404`.

### Historia 2 — Saber a qué me invitan (P1)

**Given** una invitación pendiente a mi documento · **When** consulto mis invitaciones · **Then** cada una trae el nombre del fondo.

## Requisitos funcionales

- **FR-001**: Cada integrante devuelto (listado y cambio de roles) DEBE incluir el nombre de su cuenta.
- **FR-002**: Cada invitación devuelta (creación, listados y respuesta) DEBE incluir el nombre del fondo.
- **FR-003**: Las respuestas NO DEBEN añadir correo, documento completo ni otros datos de la cuenta.

## Requisitos no funcionales

- **NFR-001**: Cambio compatible: solo añade campos de respuesta. No cambia permisos ni datos guardados.

## Contrato HTTP

Ver [`contracts/openapi.yaml`](contracts/openapi.yaml). Añade `Member.name` e `Invitation.fundName` al contrato de `004`.

## Entidades y reglas de negocio

- El nombre es el actual de la cuenta y del fondo; no se copia en la membresía ni en la invitación.

## Criterios de éxito

- **SC-001**: Las pruebas E2E comprueban ambos campos y que no aparece el correo.
