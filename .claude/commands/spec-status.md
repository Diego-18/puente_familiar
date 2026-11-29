---
description: Muestra el estado de todas las specs o el detalle de una feature
---

Genera un dashboard de progreso SDD de todo el monorepo. Es una operación de
solo lectura.

1. Lee `apps/api/specs/INDEX.md` y `apps/web/specs/INDEX.md`, y los encabezados
   de `apps/*/specs/*/spec.md`. Si el usuario dio un ID o slug, ve directo al
   detalle de esa feature.
2. Vista general: presenta una sección por workspace (`api`, `web`). Para cada
   feature muestra ID, slug, Estado, módulos afectados, tareas `[x]` sobre el
   total leyendo su `tasks.md`, y proximidad al cierre.
3. Muestra aparte las specs as-built de `apps/*/specs/modules/`; nacen
   `implemented` y no cuentan como trabajo pendiente.
4. Detalle de una feature: muestra Estado, resumen, qué artefactos existen
   (spec/plan/tasks/contrato cuando aplique), lista de tareas con
   `[ ]`/`[~]`/`[x]`, la próxima tarea ejecutable y las `Preguntas abiertas` si
   las hay.
5. No inventes progreso: si un archivo no existe, dilo explícitamente. Si el
   Estado de `spec.md` y del `INDEX.md` divergen, reporta la divergencia; manda
   `spec.md`.
