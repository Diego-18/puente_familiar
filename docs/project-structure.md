# Organización del proyecto

> Solo organización de carpetas y responsabilidades. **No incluye implementación
> de módulos de negocio.** Las decisiones y guardrails están en
> [`architecture-review.md`](architecture-review.md).

## Árbol objetivo (monorepo)

```
puente-familiar/                        # raíz del monorepo (hoy: Reto/api)
│
├── apps/
│   ├── api/                         # NestJS 11 — API REST
│   │   ├── src/
│   │   │   ├── main.ts              # bootstrap (usa configureApp)
│   │   │   ├── app.module.ts        # módulo raíz: filtros, guard, interceptores
│   │   │   ├── common/              # infraestructura transversal reutilizable
│   │   │   │   ├── config/          # validación de entorno con Zod (fail-fast)
│   │   │   │   ├── dto/             # paginación y DTOs compartidos
│   │   │   │   ├── filters/         # RFC 7807 Problem Details
│   │   │   │   ├── interceptors/    # logging HTTP
│   │   │   │   ├── middleware/      # X-Request-Id
│   │   │   │   └── setup.ts         # pipeline HTTP compartido con los E2E
│   │   │   └── modules/
│   │   │       ├── auth/            # sesión + perfil de usuario
│   │   │       ├── users/           # recurso de referencia (scaffold actual)
│   │   │       ├── families/        # familias, miembros, roles, permisos
│   │   │       ├── funds/           # fondo + ledger de movimientos
│   │   │       ├── withdrawals/     # solicitud, aprobación y desembolso
│   │   │       ├── rates/           # tasas simuladas y conversión
│   │   │       └── notifications/   # outbox; sin proveedor externo
│   │   ├── test/                    # pruebas E2E (Supertest)
│   │   ├── specs/                   # features SDD de la API
│   │   │   ├── README.md            # flujo y estados de las specs
│   │   │   ├── INDEX.md             # registro de IDs de features
│   │   │   ├── modules/             # specs as-built de módulos existentes
│   │   │   └── 001-users-crud/
│   │   │       ├── spec.md
│   │   │       ├── plan.md
│   │   │       ├── tasks.md
│   │   │       ├── data-model.md
│   │   │       ├── research.md
│   │   │       ├── contracts/openapi.yaml   # fuente de verdad del contrato
│   │   │       ├── checklists/
│   │   │       └── quickstart.md
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   ├── migrations/          # ÚNICA fuente de migraciones (R9)
│   │   │   └── seeds/               # seed reproducible de la demo (R8)
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── nest-cli.json
│   │   └── Dockerfile
│   │
│   └── web/                         # Nuxt 3 + Vue 3 + Pinia
│       ├── app.vue
│       ├── nuxt.config.ts
│       ├── pages/                   # dashboard, fondos, integrantes, aportes, retiros
│       ├── components/
│       ├── layouts/
│       ├── composables/
│       ├── stores/                  # Pinia
│       ├── services/                # cliente HTTP REST (sin lógica de negocio)
│       ├── types/
│       ├── public/
│       ├── specs/                   # features SDD del frontend (INDEX + README)
│       ├── package.json
│       ├── CONTRIBUTING.md          # flujo SDD adaptado a Nuxt
│       └── README.md
│
├── packages/
│   └── shared/                      # tipos e interfaces compartidos (R6)
│       └── README.md                # nunca lógica de negocio
│
├── infrastructure/
│   ├── docker/                      # Docker Compose de desarrollo
│   └── database/
│       ├── seeds/                   # scripts de apoyo (no migraciones)
│       └── scripts/
│
├── docs/
│   ├── architecture-review.md       # guardrails para futuras specs
│   ├── project-structure.md         # este documento
│   ├── architecture.md              # foto del sistema (SYSTEM SPEC)
│   ├── api.md                       # (por escribir)
│   └── business-rules.md            # (por escribir)
│
├── .claude/
│   ├── commands/                    # /specify, /plan, /tasks, /implement,
│   │                                # /spec-status, /qa-review, /gen-test, /run-coverage
│   ├── launch.json.example          # plantilla de dev server
│   └── napkin.md                    # runbook operativo del repo
├── .specify/
│   ├── memory/constitution.md       # normas no negociables
│   └── templates/
├── package.json                     # solo scripts que delegan a cada app; sin workspaces
├── .gitignore                       # .env fuera de git; .env.example versionado
├── CLAUDE.md                        # guía corta para agentes
└── README.md
```

## Reglas de organización

| Tema | Regla |
| --- | --- |
| Contratos HTTP | `apps/api/specs/<NNN-slug>/contracts/openapi.yaml` se escribe antes que el controlador. |
| Features | Numeración correlativa de tres dígitos; `002-families`, `003-funds-ledger`, `004-contributions`, `005-withdrawals`, `006-rates`, `007-notifications`. |
| Módulos backend | Uno por responsabilidad de negocio, **no** por tabla. Máximo los seis listados arriba en el MVP (R1). |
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
4. `/implement <workspace>` → código en `apps/api/src/modules/<modulo>/` (API) o en `apps/web/{components,composables,stores,pages}/` (web).
5. Verificación: `npm run test:all` en `apps/api/`; `npm run typecheck` + `npm run build` en `apps/web/`.

## Estado actual

- El scaffold NestJS (recurso `Users`, pipeline HTTP, SDD y contrato OpenAPI)
  **ya está en `apps/api/`**: `src/`, `test/`, `specs/`, `package.json`,
  `tsconfig.json`, etc.
- `apps/web/` es un proyecto Nuxt 4 con registro y sesión. Usa la estructura de
  Nuxt 4 (`app/`, `server/`, `shared/`), que difiere del árbol objetivo de arriba.
- Raíz del monorepo con un `package.json` que solo delega scripts (`dev:api`,
  `dev:web`, `test:all:api`); no hay `workspaces` ni `pnpm-workspace.yaml`, por
  lo que **no hay `node_modules` en la raíz**.
- `apps/api/` y `apps/web/` son proyectos npm independientes: cada uno tiene su
  propio `package.json`, `package-lock.json` y `node_modules`.
- Los comandos SDD y la constitución aplican a todo el repo y aceptan `api` o
  `web` (por defecto `api`); cada workspace tiene su propio `specs/INDEX.md`.
- Instalación: `npm run install:all` desde la raíz (ejecuta un `npm install` por
  app). Manualmente, `npm install --prefix apps/api` y
  `npm install --prefix apps/web`. `packages/shared/` es un paquete local de
  solo tipos; se enlaza con `"file:../../packages/shared"` cuando una app lo
  necesite.
- No se ha creado todavía ningún módulo de negocio.
