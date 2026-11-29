---
description: Crear una especificación SDD (fase 1: QUÉ y POR QUÉ)
---

Sigue la metodología Spec-Driven Development de este repositorio. Las reglas son
de todo el monorepo (constitución §Alcance). El agente valida cada fase con
autonomía; solo escala a intervención humana si la certeza es < 80 % (§VI).

1. Determina el workspace: `api` o `web` según lo indique el usuario; por defecto
   `api`. Lee `.specify/memory/constitution.md`,
   `.specify/templates/spec-template.md`, `apps/<workspace>/specs/INDEX.md`,
   `apps/<workspace>/specs/README.md` y la spec as-built del módulo afectado en
   `apps/<workspace>/specs/modules/` si existe.
2. Toma el «Próximo ID disponible» del índice del workspace y crea
   `apps/<workspace>/specs/<NNN-slug>/` con el slug en kebab-case. Si ya existe,
   avisa antes de sobrescribir.
3. Escribe `spec.md` con Estado `draft`, sin campo `Autor`, contexto, objetivos,
   fuera de alcance, historias Given/When/Then, `FR-xxx`, `NFR-xxx`, entidades,
   contrato afectado y criterios `SC-xxx`. **No menciones tecnología ni escribas
   código** en la spec. En la web, el contrato afectado es el de la API que
   consume; no inventes endpoints nuevos en una spec de web.
4. Rellena `Módulos/áreas afectadas`. En `Preguntas abiertas`, si la certeza es
   < 80 %, no lo asumas: deja la pregunta y pide intervención humana. Si es
   ≥ 80 %, decide con criterio documental, cita la fuente y cierra la pregunta.
   Las preguntas abiertas bloquean la validación.
5. Agrega la fila al `INDEX.md` del workspace y avanza el próximo ID.
6. Crea `checklists/requirements.md` desde la plantilla y complétalo.
7. Si no quedan preguntas abiertas y la certeza es ≥ 80 %, cambia el Estado a
   `validated` e informa del ID asignado; continúa con `/plan <workspace> <ID>`.
