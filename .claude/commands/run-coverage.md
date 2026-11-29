---
description: Ejecuta la cobertura y muestra los módulos con menor cobertura
---

Ejecuta la suite con cobertura y presenta un análisis accionable. Determina el
workspace (`api` o `web`) a partir del argumento o de la ruta.

1. En `api`, el comando es `npm run test:cov` desde `apps/api/`. La configuración
   de Jest ya excluye módulos, DTOs y `main.ts` de `collectCoverageFrom`; tenlo en
   cuenta al interpretar el resultado. En `web` no hay script de cobertura
   configurado: repórtalo como limitación, no lo inventes ni modifiques el
   `package.json` en este comando.
2. Ejecútalo y lee la tabla de cobertura (Istanbul/Jest). Extrae statements,
   branches, functions y lines por archivo.
3. Presenta una tabla ordenada de menor a mayor cobertura y marca lo que quede
   por debajo del objetivo del 80 % en lógica de negocio (constitución §V).
4. Relaciona los archivos con peor cobertura con los `FR-xxx` de sus specs y
   sugiere qué tests cubrir primero. No modifiques código en este comando.
