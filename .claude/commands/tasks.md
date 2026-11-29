---
description: Descomponer el plan en tareas SDD (fase 3: EN QUÉ ORDEN)
---

Sigue la metodología Spec-Driven Development de este repositorio, con alcance
todo el monorepo (constitución §Alcance).

1. Determina el workspace (`api` o `web`; por defecto `api`). Verifica que exista
   `apps/<workspace>/specs/<ID>/plan.md` y que `spec.md` esté `planned` o
   `validated`.
2. Lee `spec.md`, `plan.md`, el contrato que corresponda y la plantilla de tareas.
3. Escribe `apps/<workspace>/specs/<ID>/tasks.md` con IDs estables `T001` en
   adelante, marcador `[P]` para tareas paralelas, `Depende de:`, archivo(s)
   exacto(s) y un `Criterio de listo:` verificable para cada tarea. Incluye
   siempre una tarea de verificación con el comando disponible en ese workspace.
4. Regla: ninguna tarea de implementación puede empezar antes de que su contrato
   y su prueba estén definidos. Orden: contrato/datos → núcleo → HTTP/UI →
   integración.
5. Cada requisito `FR-xxx` debe aparecer citado en al menos una tarea.
6. Actualiza el Estado de `spec.md` a `tasked` y el del `INDEX.md` del workspace.
   Informa y sugiere `/implement <workspace> <ID>`. Si alguna decisión baja del
   80 % de certeza, escala antes de escribir tareas (constitución §VI).
