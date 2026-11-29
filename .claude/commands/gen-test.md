---
description: Genera un test unitario para un archivo de código del proyecto
---

Genera un test unitario completo para el archivo indicado, con autonomía y
aplicando el umbral de confianza del 80 % (constitución §VI).

1. Lee el archivo target. Si no se indicó, pídelo. Determina el workspace por la
   ruta (`apps/api` o `apps/web`).
2. Sigue la convención disponible: en `api`, Jest + `*.spec.ts`, con
   `TestingModule` de NestJS cuando haga falta; replica el patrón de
   `apps/api/src/modules/users/__tests__/users.service.spec.ts`. En `web`, si no
   hay framework de tests configurado, no lo inventes: reporta la limitación y
   pide intervención humana si hace falta elegir uno.
3. Analiza la unidad: clase/función, decoradores, dependencias, métodos públicos
   y tipos de retorno. Excluye los privados.
4. Cubre: camino feliz, casos de error del contrato (`400`/`404`/`409`/`422`
   según aplique) y reglas de negocio citadas en la spec (`FR-xxx`).
5. Usa el pipeline real cuando el test sea E2E: `configureApp(app)`, no
   reconfigurar pipes a mano. Para unitarios, mocks del puerto de repositorio.
6. Ejecuta el comando de test disponible en el workspace y reporta el resultado.
