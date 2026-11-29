# CLAUDE.md

Guía de trabajo para agentes de código en este repositorio.

## Proyecto

El monorepo contiene una API REST en NestJS 11 (`apps/api`) y un
frontend en Nuxt 4 + Vue 3 + Pinia (`apps/web`); `packages/shared` está reservado
y vacío. Persistencia en PostgreSQL con Prisma si hay `DATABASE_URL` (obligatoria
en producción) y en memoria si no. Despliegue en Netlify y Render
(`docs/deployment.md`). Se desarrolla con Spec-Driven Development (SDD).

## Alcance

Estas reglas son **de todo el repositorio**, no solo de la API: aplican a
`apps/api`, `apps/web`, `packages/shared`, `infrastructure`, `docs` y a la
configuración de la raíz. Cada workspace con código tiene su propio registro SDD
(`apps/api/specs/INDEX.md`, `apps/web/specs/INDEX.md`) y los comandos aceptan
`api` o `web` como argumento (por defecto `api`).

## Spec Driven Development

Antes de escribir código para una feature o un cambio no trivial, existe una
spec que es la fuente de verdad:

- `.specify/memory/constitution.md` — reglas no negociables (SDD, REST, contratos,
  seguridad, calidad e intervención del agente). **Es la fuente de verdad.**
- `.claude/napkin.md` — runbook operativo del repo (atajos y gotchas recurrentes).
- `apps/<workspace>/specs/INDEX.md` — registro de IDs de features (`api`, `web`).
- `apps/<workspace>/specs/README.md` — flujo, estados y convivencia de la documentación.
- `apps/<workspace>/specs/<NNN-slug>/` — spec, plan, tareas y artefactos.
- `apps/<workspace>/specs/modules/` — specs *as-built* de módulos implementados.

Flujo: `/specify` → `/plan` → `/tasks` → `/implement`, con validación del agente
en cada fase (certeza ≥ 80 %). La intervención humana solo se pide si la certeza
baja del 80 % (§VI). Comandos de seguimiento y calidad: `/spec-status`,
`/qa-review`, `/gen-test`, `/run-coverage`. Todos aceptan `<workspace>` (`api` o
`web`; por defecto `api`). Un fix puntual y sin ambigüedad puede saltar el ciclo
completo (§I de la constitución).

## Reglas no negociables (resumen; detalle en constitución §VI y §IV)

- **Autonomía con umbral**: el agente crea, edita y reestructura sin pedir
  aprobación paso a paso; valida cada fase con certeza ≥ 80 % y criterio
  documental. Solo escala a intervención humana si baja del 80 %. Si el usuario
  pidió solo «revisa/audita/evalúa», se reporta y se detiene.
- **Umbral de confianza 80 %**: si la certeza sobre una decisión de negocio o de
  código es menor al 80 %, no suponer: pedir intervención humana explicando la
  ambigüedad y las alternativas. Con certeza ≥ 80 %, decidir con el criterio
  documental de la tecnología (documentación oficial, contrato, constitución o
  specs) y citar la fuente.
- **Secretos**: nada de credenciales en código, specs, planes, tareas, commits ni
  logs. `.env` fuera de git; `.env.example` versionado y sincronizado en el mismo
  cambio que agregue o cambie variables.

## Comandos

```bash
# Instalación (un comando desde la raíz; sin workspaces ni node_modules en la raíz)
npm run install:all

# Instalación manual de una sola app
npm install --prefix apps/api
npm install --prefix apps/web

# Desarrollo
npm run dev:api                  # NestJS --watch
npm run dev:web                  # Nuxt dev

# API (desde apps/api/)
npm run typecheck
npm run lint
npm run format
npm run test                     # unitarias
npm run test -- <archivo>
npm run test -- -t "<nombre>"
npm run test:cov
npm run test:e2e
npm run test:all                 # typecheck + lint + unit + e2e + build
npm run build
```

## Arquitectura (resumen)

- `apps/api/src/main.ts` usa `configureApp(app)`; los E2E reutilizan esa misma
  función para probar el pipeline real.
- Convenciones HTTP: prefijo `/api/v1`, RFC 7807, `ValidationPipe` con
  `whitelist + forbidNonWhitelisted + transform`, `ParseUUIDPipe`, paginación
  `page`/`limit`, `{ data, meta }`, DTOs de respuesta explícitos.
- Cross-cutting (filtro de errores, interceptor de logs, guard de throttler,
  middleware de `X-Request-Id`) vive en `apps/api/src/common` y se registra en
  `AppModule`, no dentro de los métodos de negocio.
- En la API, un módulo = controlador + servicio + repositorio (puerto) + DTOs +
  pruebas. En la web, una feature = componentes, composables, stores y pages;
  `services/` es solo cliente HTTP, sin lógica de negocio.
- Detalle y foto completa del sistema: `docs/architecture.md`,
  `docs/architecture-review.md` y `docs/project-structure.md`.

## Convenciones de código

No duplicar bloques: antes de copiar, extender o extraer a un helper existente.
Nombres que revelan intención, responsabilidad única, *early return*, comentarios
del «por qué» y validación declarativa en DTOs. Sin sobre-abstracción: no crear
capas genéricas para un solo caso. El acceso a datos pasa por el puerto de cada
repositorio, y las operaciones sobre un fondo usan su transacción.
