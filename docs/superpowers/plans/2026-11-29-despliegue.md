# Despliegue Netlify + Railway Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

> **Cambio (2026-11-29):** Render sustituye a Railway. Donde este plan dice
> Railway o `railway.json`, rige el diseño y `docs/deployment.md`.

**Goal:** Publicar `apps/web` en Netlify y `apps/api` en Railway desde GitHub.

**Architecture:** Railway construye `apps/api/Dockerfile` y migra antes de arrancar;
Netlify compila Nuxt (SSR en funciones) y su servidor llama a la API.

**Tech Stack:** NestJS 11, Prisma 7, Nuxt 4, Neon PostgreSQL.

**Spec:** `docs/superpowers/specs/2026-11-29-despliegue-design.md`

## Global Constraints
- Sin secretos en repo, commits ni logs; los introduce el dueño en cada plataforma.
- Rama de despliegue: `master`. Push solo con permiso explícito.
- Node: `^22.22.3 || ^24.15.0 || >=26.0.0`.
- Producción nunca usa el proyecto Neon `hackaton30x`.

## Review Focus
- Falta `DATABASE_URL`: la API debe fallar al arrancar con mensaje claro (ya cubierto por `env.schema`).
- Migración fallida: el despliegue se detiene y sigue la versión anterior.
- `NUXT_API_BASE_URL` ausente o sin `/api/v1`: la web no contacta la API; lo detecta la prueba final.
- Ruta distinta de `/` recargada en Netlify: debe renderizar, no dar 404.
- Cookie de sesión en HTTPS: debe persistir tras recargar.

---

### Task 1: Imagen de la API capaz de migrar

**Files:** Modify `apps/api/Dockerfile`, `apps/api/package.json`, `apps/api/package-lock.json`; Create `apps/api/railway.json`

**Interfaces:** Produces: la imagen ejecuta `npm run db:deploy` y `node dist/main`.

- [ ] **Step 1: Reproducir el fallo.** `docker build -t pf-api apps/api` y `docker run --rm pf-api npm run db:deploy` → falla (no hay Prisma CLI).
- [ ] **Step 2:** Mover `prisma` a `dependencies`: `npm install --prefix apps/api prisma@^7.10.1 --save-prod`.
- [ ] **Step 3:** En la etapa `runtime` del Dockerfile, copiar `prisma/` y `prisma.config.ts` desde `build`.
- [ ] **Step 4:** Crear `apps/api/railway.json`: `build.builder` `DOCKERFILE`; `build.watchPatterns` `["/apps/api/**"]`; `deploy.preDeployCommand` `["npm run db:deploy"]`; `deploy.healthcheckPath` `/health`; `deploy.restartPolicyType` `ON_FAILURE`.
- [ ] **Step 5: Verificar** con un PostgreSQL desechable en Docker: `db:deploy` aplica 7 migraciones; el contenedor con `DATABASE_URL`, `PORT` y `NODE_ENV=production` responde 200 en `/health`.
- [ ] **Step 6:** `npm --prefix apps/api run test:all` → pasa.

### Task 2: Build de la web para Netlify

**Files:** Create `netlify.toml`; Modify `.gitignore` solo si no ignora `.netlify/`

- [ ] **Step 1:** `netlify.toml`: `base = "apps/web"`, `command = "npm run build"`, `publish = "dist"`, `NODE_VERSION = "24"`.
- [ ] **Step 2: Verificar** `NITRO_PRESET=netlify npm run build` en `apps/web` → existen `dist/` y `.netlify/functions-internal/`.
- [ ] **Step 3:** `npm run test` y `npm run typecheck` en `apps/web` → pasan.

### Task 3: Guía y commit

**Files:** Create `docs/deployment.md`

- [ ] **Step 1:** Documentar ajustes de cada plataforma y nombres de variables (sin valores). En Railway: Root Directory `apps/api`, Config File `/apps/api/railway.json`.
- [ ] **Step 2:** Commit en rama `chore/despliegue`, integrar en `QA` y `master` (flujo del repo).
- [ ] **Step 3:** Pedir permiso y hacer push.

### Task 4: Publicar

- [ ] **Step 1:** Crear proyecto Neon `puente-familiar-prod` (región `aws-us-east-2`, PostgreSQL 17).
- [ ] **Step 2 (dueño):** Servicio Railway desde GitHub, variables y dominio público.
- [ ] **Step 3:** Sitio Netlify desde GitHub con `NUXT_API_BASE_URL=<url-railway>/api/v1`.
- [ ] **Step 4 (dueño):** `CORS_ORIGINS=<url-netlify>` en Railway.
- [ ] **Step 5: Verificar** `/health` 200; registro, sesión, recarga y creación de un fondo en la web.
