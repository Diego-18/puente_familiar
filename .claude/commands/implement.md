---
description: Implementar las tareas SDD validadas (fase 4: CÓDIGO)
---

Sigue la metodología Spec-Driven Development de este repositorio. El agente
procede con autonomía (constitución §VI): no necesita aprobación humana por cada
tarea. Si el usuario pidió solo una revisión o auditoría, reporta y se detiene.

1. Determina el workspace (`api` o `web`; por defecto `api`). Lee la constitución,
   `apps/<workspace>/specs/<ID>/spec.md`, `plan.md`, `tasks.md` y el contrato que
   corresponda.
2. Implementa **solo** las tareas pendientes (`[ ]`), respetando `Depende de:` y
   `[P]`. Marca `[~]` las que queden bloqueadas y explica el motivo.
3. Si la certeza sobre una decisión de negocio o de código es < 80 %, detente y
   pide intervención humana; no inventes una regla ni una API. Con ≥ 80 %, usa el
   criterio documental de la tecnología y cita la fuente.
4. Tras cada tarea, marca `[x]` y verifica con `npm run typecheck` dentro del
   workspace (`apps/api` o `apps/web`).
5. El código debe conformar el contrato; si hay divergencia, corrige el código,
   nunca el contrato sin revisión explícita del plan.
6. Pasa el Estado a `in-progress` al empezar. Al terminar ejecuta la verificación
   disponible: `npm run test:all` en `api`; `npm run typecheck` y `npm run build`
   en `web`. Si un workspace no tiene suite de tests, no la inventes: documenta
   la limitación en el plan. Solo con verde pasa `tasks.md` y `spec.md` a
   `implemented` y actualiza el `INDEX.md` del workspace.
7. Si el trabajo tocó un módulo existente, actualiza su spec en
   `apps/<workspace>/specs/modules/`. Resume los IDs `T0xx` completados.
