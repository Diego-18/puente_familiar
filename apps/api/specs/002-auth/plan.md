# Plan de implementación: Registro e inicio de sesión

**ID de feature**: `002-auth` · **Spec**: [`spec.md`](./spec.md) · **Fecha**: `2026-11-28`

## Contexto técnico

NestJS 11, persistencia en memoria. **Sin dependencias nuevas** (`node:crypto`).

## Constitution check

SDD, REST (`registrations`, `sessions`), contrato previo al código, denegar por
defecto, sin secretos en el repo y pruebas unitarias + E2E: ✅.

## Decisiones

[`research.md`](./research.md) y [`data-model.md`](./data-model.md).

## Impacto en módulos existentes

- `users`: `UsersController` exige `admin`; `UsersService` expone `findByEmail`.
- `common`: variables `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SESSION_TTL_SECONDS`; Swagger con Bearer.
- `health`: público.
- Los E2E de `001` se autentican como administrador.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Reinicio borra cuentas y sesiones | Documentado; se resuelve con base de datos |
| Fuerza bruta distribuida | Límite por origen; bloqueo por cuenta fuera de alcance |
| Tras un proxy todos comparten cupo | Pendiente (auditoría R-10) |

## Verificación

`npm run test:all`.
