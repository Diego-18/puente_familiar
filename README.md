# Puente Familiar

Gestión financiera familiar transfronteriza.

Monorepo del proyecto: **API REST con NestJS 11** y **frontend con Nuxt 4 + Vue 3**.
Arquitectura: monolito modular, API REST, PostgreSQL con Prisma, contratos
compartidos y Spec-Driven Development (SDD).

## Estructura

```
puente-familiar/
├── apps/
│   ├── api/                 # NestJS 11 (scaffold base + módulos de negocio)
│   │   └── specs/           # features SDD de la API (INDEX + README)
│   └── web/                 # Nuxt 3 + Vue 3 + Pinia
│       └── specs/           # features SDD del frontend (INDEX + README)
├── packages/shared/         # tipos y contratos (sin lógica de negocio)
├── infrastructure/          # docker y scripts de base de datos
├── docs/                    # arquitectura, estructura y reglas de negocio
├── CLAUDE.md                # guía corta para agentes de código (todo el repo)
├── .claude/commands/        # /specify, /plan, /tasks, /implement,
│                            # /spec-status, /qa-review, /gen-test, /run-coverage
├── .gitignore               # .env fuera de git; .env.example versionado
└── .specify/                # constitución y plantillas SDD
```

## Documentación

- [`docs/architecture-review.md`](docs/architecture-review.md) — revisión de la
  arquitectura propuesta y guardrails para futuras specs.
- [`docs/project-structure.md`](docs/project-structure.md) — árbol completo y
  reglas de organización.
- [`apps/api/README.md`](apps/api/README.md) — uso de la API y flujo SDD.
- [`apps/api/specs/README.md`](apps/api/specs/README.md) — flujo SDD de la API.
- [`apps/web/README.md`](apps/web/README.md) — estructura del frontend.
- [`apps/web/specs/README.md`](apps/web/specs/README.md) — flujo SDD del frontend.

## Instalación de dependencias

Cada aplicación es un proyecto npm independiente: **no hay workspaces** y no se
instala nada en la raíz. Cada una tiene su propio `package.json`,
`package-lock.json` y `node_modules`. Desde la raíz, un solo comando instala
ambas apps:

```bash
npm run install:all
```

Si solo quieres reinstalar una, el comando manual es igual de directo:

```bash
npm install --prefix apps/api   # API (NestJS)
npm install --prefix apps/web   # Web (Nuxt)
```

`packages/shared/` no necesita instalación: contiene solo tipos y contratos. Si
una app llega a importarlo, se enlaza añadiendo
`"@puente-familiar/shared": "file:../../packages/shared"` a su `package.json` y
instalando esa app.

Requisito: Node 22.22.3 o superior (22.x), 24.15 o superior (24.x), o 26 en adelante.

## Arranque

```bash
npm run dev:api
npm run dev:web
```

- API: `http://localhost:3000/api/v1`
- Swagger: `http://localhost:3000/api/docs`
- Web: `http://localhost:3000` (Nuxt, puerto por defecto)

## Verificación de la API

```bash
npm run test:all:api
```

## Estado

La estructura está creada. Solo se ha implementado el scaffold base de la API
(recurso `Users` de referencia) y el esqueleto mínimo de Nuxt. Los módulos de
negocio (familias, fondos, aportes, retiros, tasas, notificaciones) se
añadirán como features SDD, una a una, tras su spec y su contrato OpenAPI.
