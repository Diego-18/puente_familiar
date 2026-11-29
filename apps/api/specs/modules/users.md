# Módulo `users` — spec as-built

**Estado**: `implemented` · **Fecha**: 2026-11-28 · **Feature de origen**:
[`001-users-crud`](../001-users-crud/spec.md)

> Baseline retroactivo de código ya existente. No tiene `plan.md` ni `tasks.md`.
> Léela antes de modificar este módulo; para trabajo nuevo abre una feature con
> `/specify`.

## Responsabilidad

CRUD de usuarios y recurso de referencia del scaffold. Demuestra de extremo a
extremo las convenciones REST, la validación, los errores RFC 7807 y la
trazabilidad SDD del proyecto.

## Superficie HTTP

Prefijo global `/api/v1`. Los endpoints de salud viven fuera del prefijo
(`/health`, `/health/live`, `/health/ready`).

| Método | Ruta | Éxito | Errores principales |
|---|---|---|---|
| `POST` | `/users` | `201` + `Location` | `409` email duplicado, `422` validación |
| `GET` | `/users` | `200` `{ data, meta }` | `422` paginación/filtros inválidos |
| `GET` | `/users/:id` | `200` documento raíz | `400` UUID malformado, `404` inexistente |
| `PUT` | `/users/:id` | `200` reemplazo completo | `400`, `404`, `409`, `422` |
| `PATCH` | `/users/:id` | `200` actualización parcial | `400`, `404`, `409`, `422` cuerpo vacío |
| `DELETE` | `/users/:id` | `204` sin cuerpo | `400`, `404` |

## Estructura y dependencias

- `users.controller.ts` — endpoints, `ParseUUIDPipe`, `Location`, códigos.
- `users.service.ts` — reglas de negocio: normalización de email, unicidad
  insensible a mayúsculas, paginación, `404`/`409`.
- `users.repository.ts` — puerto `USER_REPOSITORY` e `InMemoryUserRepository`.
  La persistencia es en memoria **por diseño**; sustituir el proveedor no debe
  obligar a cambiar controlador ni servicio.
- `dto/` — request con `class-validator` y response explícita
  (`UserResponseDto`, `UserListResponseDto`); nunca se devuelve la entidad cruda.

## Reglas vigentes

- `whitelist + forbidNonWhitelisted + transform` en el `ValidationPipe` global.
- Usuario con `role=member` por defecto; `createdAt`/`updatedAt` en ISO-8601.
- Errores como Problem Details (`application/problem+json`) vía
  `ProblemDetailsFilter`, con `X-Request-Id` en cada respuesta.
- El contrato HTTP fuente de verdad es
  [`contracts/openapi.yaml`](../001-users-crud/contracts/openapi.yaml).

## Deuda y riesgos conocidos

- Los E2E comparten el repositorio en memoria entre casos: las aserciones de
  `meta.total` dependen del orden de ejecución. El caso aislado pasa; la suite
  completa no (espera `total: 2`, obtiene `4`). Pendiente de aislar.
- El validador de cuerpo vacío de PATCH es un `ClassDecorator` propio con
  `registerDecorator`, porque `@Validate` de `class-validator` es de propiedad.
- Auth/roles aún no están implementados (`role` es dato, no autorización).
