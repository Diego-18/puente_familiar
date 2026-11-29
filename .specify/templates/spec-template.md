# Especificación: [Título corto]

**ID de feature**: `NNN-slug` · **Estado**: `draft` · **Creada**: `YYYY-MM-DD` · **Módulos/áreas afectadas**: [ej. users, common]

> Sin campo `Autor`: la autoría vive en el historial de git.

## Contexto

[Qué problema resuelve, quién lo padece y por qué importa. Sin soluciones técnicas.]

## Objetivos

- [Objetivo observable 1]
- [Objetivo observable 2]

## Fuera de alcance

- [Lo que explícitamente NO se hace en esta iteración]

## User scenarios & testing

### Historia 1 — [título] (Prioridad: P1)

**Como** [actor], **quiero** [acción], **para** [beneficio].

**Given** [estado inicial] · **When** [acción] · **Then** [resultado observable].

- Aceptación: [criterio verificable con código de estado / cuerpo]
- Aceptación: [caso de error verificable]

### Historia 2 — [título] (Prioridad: P2)

[Igual formato]

## Requisitos funcionales

- **FR-001**: El sistema DEBE [comportamiento observable y testeable].
- **FR-002**: El sistema DEBE [..].

## Requisitos no funcionales

- **NFR-001**: [rendimiento / seguridad / observabilidad / compatibilidad].

## Contrato HTTP (si aplica)

Referencia al contrato que se escribirá en `plan.md`: `contracts/openapi.yaml`.
No duplicar aquí el esquema completo; sí indicar qué endpoints cambian y si se
rompe un contrato existente.

## Entidades y reglas de negocio

- [Entidad]: [campos, invariantes, reglas de unicidad]

## Preguntas abiertas

- [Preguntas sin resolver. Si la certeza es < 80 %, **no asumir**: bloquean la
  validación y requieren intervención humana. Si es ≥ 80 %, decidir con el
  criterio documental de la tecnología, citar la fuente y cerrar la pregunta.]
- Si no quedan preguntas, borrar esta sección antes de pasar a `validated`.

## Criterios de éxito

- **SC-001**: [métrica medible, p. ej. "el 100 % de los endpoints del contrato
  tienen prueba E2E"].
- **SC-002**: [métrica medible].
