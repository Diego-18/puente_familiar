# Constitución del proyecto

> Normas no negociables que gobiernan **toda** especificación, plan, tarea e
> implementación de este repositorio. Firmada el 2026-11-28. Version 1.0.
> Toda divergencia debe documentarse en la sección *Complexity Tracking* del plan.
> Si la certeza es < 80 %, requiere intervención humana antes de escribir código;
> si es ≥ 80 %, el agente decide con criterio documental (§VI).
>
> **Alcance**: todo el monorepo — `apps/api`, `apps/web`, `packages/shared`,
> `infrastructure`, `docs` y configuración raíz. Las secciones II y III describen
> convenciones HTTP de la API; el resto (SDD, autonomía, secretos, calidad) es
> transversal a frontend, backend y trabajo general.

## I. Spec-Driven Development (SDD)

- Ningún código de producción se escribe sin un `spec.md`, `plan.md` y `tasks.md`
  completos y validados en `apps/<workspace>/specs/<NNN-slug>/` (`api` o `web`).
  La validación la hace el agente cuando la certeza es ≥ 80 % (§VI); si baja,
  escala a intervención humana.
- El orden es obligatorio: **Especificar → Planificar → Descomponer tareas →
  Implementar → Verificar**. Se respeta el gate de cada fase.
- `spec.md` describe **QUÉ** y **POR QUÉ** (comportamiento observable, sin
  tecnología). `plan.md` describe **CÓMO**. `tasks.md` describe **EN QUÉ ORDEN**.
- El contrato HTTP (`contracts/openapi.yaml`) se escribe **antes** que el
  controlador. El código debe conformar el contrato, no al revés.
- En una feature de web, el contrato que se respeta es el de la API que consume;
  no se inventan endpoints desde el frontend. Si no existe, se abre primero una
  spec de API.
- Toda tarea implementada referencia su ID (`T0xx`) en el mensaje de commit o en
  la descripción del PR. Trazabilidad spec ↔ tarea ↔ código ↔ test.
- Cada requisito funcional de la spec tiene al menos una prueba automatizada que
  lo verifique.
- **Excepción de fix trivial**: un cambio puntual, de alcance obvio y sin
  ambigüedad (corregir un error de tipos, un typo, ajustar una línea) puede
  hacerse directamente, sin el ciclo completo. Ante duda, se trata como feature y
  se abre `/specify`. Se aplica el mismo umbral de confianza (§VI).

## II. Diseño REST

- Recursos en **sustantivos plurales** y `kebab-case`; nunca verbos en la URL
  (`/users`, no `/getUsers`). Versionado por URI: `/api/v1/...`.
- Semántica HTTP correcta: `GET` 200, `POST` 201 + `Location`, `PATCH`/`PUT` 200,
  `DELETE` 204 (sin cuerpo), `404` para recurso inexistente, `409` para conflicto
  de negocio, `422` para errores de validación de cuerpo, `429` para rate limit.
- `GET`, `PUT` y `DELETE` son **idempotentes**; `POST` no. `PATCH` es parcial y
  `PUT` es reemplazo completo.
- Los filtros, orden y paginación van en la **query string**; nunca en el body de
  un `GET`. Paginación: `page` (1-based) y `limit` (máx. 100).
- Las colecciones devuelven `{ data, meta: { page, limit, total, totalPages } }`.
  Un recurso individual se devuelve **sin envolver**, como documento raíz.
- Errores en **RFC 7807 Problem Details** con `Content-Type:
  application/problem+json`. Nunca se filtran stack traces ni mensajes internos
  al cliente.

## III. Contratos y validación

- La fuente de verdad del contrato es `apps/api/specs/<_id>/contracts/openapi.yaml`.
  Swagger se genera desde los DTOs y debe coincidir con ese contrato.
- **Toda** entrada se valida en el límite con `class-validator`: `whitelist:
  true`, `forbidNonWhitelisted: true`, `transform: true`. Nunca se confía en el
  body del request.
- Los DTOs de respuesta son explícitos: no se devuelve la entidad de dominio
  directamente. Nunca se exponen campos sensibles (contraseñas, tokens, etc.).
- Los identificadores son UUID v4 y se validan con `ParseUUIDPipe`.

## IV. Seguridad y operabilidad

- `helmet` activo, CORS restringido por configuración (nunca `*` en producción),
  rate limiting global, y `body limit` acotado.
- Configuración **solo** desde variables de entorno, validadas al arrancar con
  Zod. La app falla rápido (`fail-fast`) si falta una variable obligatoria.
- Cada respuesta lleva `X-Request-Id` para correlacionar logs. Los logs son
  estructurados y no incluyen PII ni secretos.
- Endpoints de salud `/health`, `/health/live`, `/health/ready` fuera del prefijo
  de la API. Shutdown graceful habilitado.
- Sin secretos en el repositorio: solo `.env.example` se versiona.

## V. Calidad y pruebas

- Cobertura mínima: **80 %** en lógica de negocio (`services`); las pruebas de
  servicio son unitarias y no dependen de infraestructura real.
- Pruebas E2E para **cada endpoint** del contrato, incluyendo al menos un caso
  de error por endpoint.
- `npm run test:all` (typecheck + lint + unit + e2e + build) debe pasar en verde
  antes de marcar una feature como completada.
- Un módulo = una carpeta con controlador, servicio, repositorio (puerto),
  DTOs y sus pruebas. Dependencias hacia adentro: el controlador nunca accede
  al almacenamiento directamente.

## VI. Autonomía del agente e intervención humana

- **Autonomía por defecto**: el agente crea, edita y reestructura código, specs,
  documentación y estructura del proyecto sin esperar una aprobación humana por
  cada cambio: pedirla para todo convertiría al desarrollador en un cuello de
  botella. El gate es el orden SDD y el umbral de confianza de abajo; la
  validación de cada fase la hace el agente. Si el usuario pidió expresamente
  solo «revisa», «audita», «identifica» o «evalúa», esa operación es de solo
  lectura: se reporta el hallazgo y se detiene.
- **Umbral de confianza 80 %**: si la certeza sobre una decisión de negocio o de
  código es **menor al 80 %**, el agente no supone: se detiene y pide intervención
  humana, indicando qué es ambiguo y qué alternativas existen. Si la certeza es
  **≥ 80 %**, decide y ejecuta el cambio (crear, editar, reestructurar y avanzar
  de fase) apoyándose en el criterio documental de la tecnología correspondiente
  (documentación oficial, contrato OpenAPI, esta constitución y las specs del
  repo), citando la fuente. Nunca se inventa una regla de negocio ni una API
  «por costumbre».
- **Secretos** (ver §IV): ningún dato sensible se escribe en código, specs, plans,
  tasks, commits ni logs; todo vive en `.env` (ignorado) y su estructura en
  `.env.example` (versionado), que se actualiza en el mismo cambio. Si aparece un
  secreto real durante una investigación, no se repite: se menciona de forma
  genérica.

## Gobernanza

- Esta constitución se revisa al cerrar cada feature. Cambios requieren
  justificación en `apps/<workspace>/specs/<id>/plan.md` → *Complexity Tracking*
  y una nueva versión con fecha.
