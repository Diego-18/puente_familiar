# Napkin Runbook

## Curation Rules
- Re-prioritize on every read. Keep only recurring, high-value guidance.
- Max 10 items per category. Each item includes date + "Do instead".

## Execution & Validation (Highest Priority)
1. **[2026-11-28] SDD es obligatorio en todo el repo**
   Do instead: antes de escribir código, verificar `apps/<workspace>/specs/<NNN-slug>/spec.md`, `plan.md` y `tasks.md` (`api` o `web`); en API también `contracts/openapi.yaml`; seguir `/specify <workspace> → /plan → /tasks → /implement`.
2. **[2026-11-28] El contrato OpenAPI manda sobre el código**
   Do instead: si Swagger y `contracts/openapi.yaml` divergen, corregir el código; solo editar el contrato tras revisar el plan.
3. **[2026-11-28] Verificación completa antes de dar por terminado cualquier cambio**
   Do instead: en API ejecutar `npm run test:all` (typecheck + lint + unit + e2e + build); en web, `npm run typecheck` + `npm run build`; no marcar tareas `[x]` si falla.
4. **[2026-11-28] Los E2E deben usar el pipeline real**
   Do instead: llamar a `configureApp(app)` en el test en vez de reconfigurar pipes/filtros a mano.
5. **[2026-11-28] Los e2e comparten el repositorio en memoria entre casos**
   Do instead: no afirmar `meta.total` global sin resetear estado; para diagnosticar, ejecutar el caso aislado con `npx jest --config ./test/jest-e2e.json --runInBand -t "<nombre>"`.

## Shell & Command Reliability
1. **[2026-11-28] Un comando instala las apps por separado**
   Do instead: `npm run install:all` desde la raíz; para una sola app, `npm install --prefix apps/api` o `...apps/web`. No ejecutar `npm install` en la raíz ni crear workspaces/`node_modules` raíz.
2. **[2026-11-28] PowerShell puede fallar con "Acceso denegado" al spawnear**
   Do instead: reintentar una vez; si persiste, usar herramientas de archivo dedicadas y dejar el movimiento de carpetas para cuando vuelva.
3. **[2026-11-28] No mover archivos mientras un `npm install` corre en segundo plano**
   Do instead: crear documentos y carpetas nuevas con `write`; mover el scaffold solo tras la notificación de fin del install.
4. **[2026-11-28] `npx nest` no está instalado globalmente**
   Do instead: usar los scripts de `package.json` (`npm run start:dev`, `npm run build`).
5. **[2026-11-28] `Remove-Item` falla en `node_modules` sincronizado por OneDrive**
   Do instead: vaciar con `robocopy <carpeta-vacía> node_modules /MIR /R:0 /W:0`, luego borrar la carpeta vacía.

## REST & API Guardrails
1. **[2026-11-28] `@Validate` de class-validator es decorador de propiedad, no de clase**
   Do instead: para validar el objeto completo en un DTO, registrar un `ClassDecorator` con `registerDecorator({ target, propertyName: 'body', validator: Constraint })` o un pipe; nunca aplicar `@Validate` sobre la clase (TS1238 y `target` acaba siendo `Function`).
2. **[2026-11-28] Errores siempre RFC 7807**
   Do instead: lanzar `HttpException` desde el servicio y dejar que `ProblemDetailsFilter` produzca `application/problem+json`.
3. **[2026-11-28] 422 es para validación de cuerpo; 400 para sintaxis de ruta**
   Do instead: `ValidationPipe.exceptionFactory` → 422 con `errors[]`; `ParseUUIDPipe` por defecto → 400.
4. **[2026-11-28] Nunca devolver la entidad cruda ni campos sensibles**
   Do instead: mapear con `UserResponseDto.from(...)` y mantener `whitelist + forbidNonWhitelisted`.
5. **[2026-11-28] Persistencia en memoria por diseño**
   Do instead: programar contra `USER_REPOSITORY`; para BD real, registrar otro proveedor en el módulo, sin tocar controlador ni servicio.

## Domain Guardrails (futuras specs)
1. **[2026-11-28] Ledger inmutable, partida simple**
   Do instead: derivar el saldo por `(fund_id, currency)` desde líneas append-only; nunca actualizar un campo `balance` como fuente de verdad.
2. **[2026-11-28] Idempotencia con mecanismo real**
   Do instead: `idempotency_key` UNIQUE en BD, transacción con `FOR UPDATE`, y transiciones de estado condicionales (`WHERE status = 'PENDING'`).
3. **[2026-11-28] Dinero nunca en float**
   Do instead: `amount_minor` entero, `rate_applied`, `as_of` y `source='SIMULATED'`; fijar redondeo en la spec.
4. **[2026-11-28] Aprobar no es desembolsar**
   Do instead: `DRAFT → PENDING → APPROVED → DISBURSED`, con `REJECTED`/`CANCELLED` y reglas de transición documentadas.
5. **[2026-11-28] Seis módulos como máximo en el MVP**
   Do instead: Auth/Users, Families, Funds, Withdrawals, Rates, Notifications; `Approvals` es un estado, no un módulo.
6. **[2026-11-28] Un único paquete compartido**
   Do instead: `packages/shared` solo tipos y contratos; nunca lógica ni reglas financieras.
7. **[2026-11-28] Una sola fuente de migraciones y seed reproducible**
   Do instead: migraciones en `apps/api/prisma/migrations`; seed del flujo completo para la demo.
8. **[2026-11-28] Demo funcional antes que arquitectura sofisticada**
   Do instead: evitar microservicios, Kubernetes, Kafka y event sourcing; priorizar el flujo extremo a extremo y las reglas financieras.

## User Directives
1. **[2026-11-28] Confianza <80 % → intervención humana; ≥80 % → decidir y ejecutar con documentación**
   Do instead: si una decisión de negocio o código no alcanza 80 % de certeza, parar y explicar la ambigüedad y las opciones; si alcanza, decidir con docs oficiales/contrato/constitución, ejecutar el cambio y citar la fuente. Nunca inventar reglas ni APIs.
2. **[2026-11-28] Autonomía del agente con umbral**
   Do instead: crear, editar y reestructurar sin pedir aprobación por cada cambio; el gate es el orden SDD y el umbral del 80 %, no el humano. Si el usuario pidió «revisa/audita/evalúa», solo informar y detenerse (constitución §VI).
3. **[2026-11-28] El usuario eligió Spec-Driven Development y recurso Users de ejemplo**
   Do instead: mantener ese alcance en todas las entregas de este scaffold y no sustituirlo por DDD salvo petición explícita.
4. **[2026-11-28] El usuario escribe en español**
   Do instead: responder y documentar en español, con código y nombres de archivo en inglés.
5. **[2026-11-28] El usuario hace `npm install` manualmente**
   Do instead: preparar la estructura y los `package.json`, pero no ejecutar instalaciones de dependencias salvo petición explícita.
6. **[2026-11-28] Monorepo con API y web separadas**
   Do instead: código y specs de backend en `apps/api/`, frontend en `apps/web/`; reglas de dominio en `docs/architecture-review.md`.
7. **[2026-11-28] Reglas repo-wide, no exclusivas de la API**
   Do instead: aplicar constitución, umbral del 80 % y SDD también a `apps/web`, `packages/shared`, `infrastructure` y `docs`; los comandos aceptan `api` o `web` (por defecto `api`) y cada workspace tiene su propio `specs/INDEX.md`.
