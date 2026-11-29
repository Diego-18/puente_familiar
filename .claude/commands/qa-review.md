---
description: Audita un módulo y reporta gaps de testing priorizados
---

Analiza el archivo o módulo indicado y produce un reporte de gaps de testing. Es
una operación de solo lectura: reporta hallazgos y no modifica nada.

1. Determina el workspace por la ruta (`apps/api` o `apps/web`). Detecta el
   framework de testing: en `api` es Jest con `*.spec.ts`
   (`apps/api/package.json`); en `web` todavía no hay framework de tests
   configurado — repórtalo como hallazgo, no lo inventes.
2. Determina el scope. Si el usuario pasó una ruta, analízala; si pasó un módulo,
   analiza controlador, servicio y repositorio (API) o componentes, composables,
   stores y páginas (web); si no pasó nada, pregunta qué módulos priorizar o usa
   módulos sin spec en `apps/<workspace>/specs/modules/`.
3. Para cada archivo, lee el código, busca su test correspondiente y lista los
   métodos públicos sin cobertura. Compara también los `FR-xxx` de la spec de la
   feature con los tests existentes.
4. Clasifica cada hueco por prioridad: alto (regla de negocio o caso de error del
   contrato), medio (camino feliz sin test), bajo (detalle de presentación).
5. Presenta una tabla con archivo, método, prioridad y recomendación concreta.
   Termina con los 3 hallazgos más importantes. No escribas tests en este comando.
