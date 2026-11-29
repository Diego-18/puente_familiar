---
description: Crear el plan técnico SDD (fase 2: CÓMO)
---

Sigue la metodología Spec-Driven Development de este repositorio. El agente
actúa con autonomía (constitución §VI); no espera aprobación humana salvo que la
certeza sea < 80 %.

1. Determina el workspace (`api` o `web`; por defecto `api`) y verifica que
   `apps/<workspace>/specs/<ID>/spec.md` tenga Estado `validated` o superior. Si
   está `draft`, valídala tú con el umbral del 80 %: sin preguntas abiertas y
   certeza ≥ 80 %, cambia el Estado a `validated`; si baja, escala a intervención
   humana.
2. Lee la constitución, la spec, la spec as-built del módulo, `docs/architecture.md`
   y la plantilla de plan.
3. Escribe `apps/<workspace>/specs/<ID>/plan.md`: contexto técnico, constitution
   check, impacto en módulos existentes, riesgos, decisiones con alternativas
   rechazadas, modelo de datos, contratos, estructura de archivos y cómo se
   verificará el cambio.
4. Si el workspace es `api`, escribe `apps/api/specs/<ID>/contracts/openapi.yaml`
   antes de cualquier código. Si es `web`, no crees un contrato HTTP nuevo:
   referencia el contrato de la API que consume y documenta componentes,
   composables, stores y pages. Si no hay contrato que consumir, escala a
   intervención humana.
5. Escribe `data-model.md` y `research.md` (en web, modelo de estado de Pinia y
   decisiones de UI).
6. Si una decisión viola la constitución, documentarla en *Complexity Tracking*.
   Si la certeza es < 80 %, escalar a intervención humana antes de continuar; si
   es ≥ 80 %, decidir con criterio documental y citar la fuente.
7. Actualiza el Estado de `spec.md` a `planned`. Informa y sugiere
   `/tasks <workspace> <ID>`.
