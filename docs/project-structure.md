# Organización del proyecto

> Organización de carpetas y responsabilidades. Las decisiones y guardrails están en
> [`architecture-review.md`](architecture-review.md).

## Árbol del monorepo

```
puente-familiar/
├── apps/
│   ├── api/                         # NestJS 11
│   │   ├── prisma/                  # schema.prisma y migrations/ (única fuente, R9)
│   │   ├── src/
│   │   │   ├── main.ts              # bootstrap (usa configureApp)
│   │   │   ├── app.module.ts        # filtros, guards e interceptores globales
│   │   │   ├── common/              # config, database, documents, errores, logs
│   │   │   ├── modules/             # auth, users, funds, exchange-rates,
│   │   │   │                        # contributions, withdrawals, ledger,
│   │   │   │                        # notifications, health
│   │   │   └── seed/                # datos de demostración
│   │   ├── test/                    # E2E (Supertest)
│   │   ├── specs/                   # INDEX, README, modules/ y NNN-slug/
│   │   ├── Dockerfile
│   │   ├── prisma.config.ts
│   │   └── CONTRIBUTING.md
│   └── web/                         # Nuxt 4
│       ├── app/                     # pages, components, composables, stores,
│       │                            # middleware, services, utils
│       ├── server/                  # sesión y proxy hacia la API
│       ├── shared/                  # tipos del contrato
│       ├── specs/
│       └── nuxt.config.ts
├── packages/shared/                 # reservado, hoy vacío (R6)
├── infrastructure/database/         # reservado para seeds y scripts
├── docs/
├── .claude/                         # comandos SDD y runbook
├── .specify/                        # constitución y plantillas
├── render.yaml                      # despliegue de la API
├── netlify.toml                     # despliegue de la web
├── package.json                     # scripts que delegan en cada app; sin workspaces
└── CLAUDE.md
```

## Reglas de organización

| Tema | Regla |
| --- | --- |
| Contratos HTTP | `apps/api/specs/<NNN-slug>/contracts/openapi.yaml` se escribe antes que el controlador. |
| Features | Numeración correlativa de tres dígitos, registrada en el `INDEX.md` de cada workspace. |
| Módulos backend | Uno por responsabilidad de negocio, **no** por tabla. |
| Dependencias | `controller → service → repository (puerto)`. El controlador nunca accede al almacenamiento. |
| Shared | Solo tipos, DTOs de contrato y constantes. Sin reglas financieras ni lógica de negocio (R6). |
| Migraciones | Solo `apps/api/prisma/migrations` (R9). `infrastructure/database/` guarda seeds y scripts de apoyo. |
| Frontend | `services/` solo llama a la API; las reglas de negocio se validan en backend. |
| Specs de frontend | Si una feature es solo UI, va en `apps/web/specs/`; si toca contrato o reglas, va en `apps/api/specs/`. |
| Entornos | `.env.example` por app; nunca se versiona `.env`. |
| Pruebas | Unitarias junto al service (`__tests__/`); E2E en `apps/api/test/`. |

## Flujo de una feature en esta estructura

1. `/specify <workspace>` → `apps/<workspace>/specs/<NNN-slug>/spec.md` (QUÉ / POR QUÉ, sin tecnología).
2. `/plan <workspace>` → `plan.md`; en API además `contracts/openapi.yaml` + `data-model.md` antes de código.
3. `/tasks <workspace>` → `tasks.md` con IDs `T0xx`.
4. `/implement <workspace>` → código en `apps/api/src/modules/<modulo>/` (API) o en `apps/web/app/` (web).
5. Verificación: `npm run test:all` en `apps/api/`; `npm run test`, `npm run typecheck` y `npm run build` en `apps/web/`.

## Estado actual

- Qué está implementado: registro de features de la
  [API](../apps/api/specs/INDEX.md) y la [web](../apps/web/specs/INDEX.md).
- `apps/api/` y `apps/web/` son proyectos npm independientes, cada uno con su
  `package-lock.json`. La raíz no tiene `node_modules` ni workspaces.
- Instalación: `npm run install:all` desde la raíz.
- Los comandos SDD y la constitución aplican a todo el repo y aceptan `api` o
  `web` (por defecto `api`).
- Publicación: [despliegue](deployment.md).
