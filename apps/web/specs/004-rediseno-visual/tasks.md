# Plan de tareas: Rediseño visual

**ID de feature**: `004-rediseno-visual` · **Plan**: [`plan.md`](plan.md) · **Estado**: `implemented`

- [x] T001 Pruebas y utilidades `moneyParts` e `initials`
- [x] T002 Estilos, tipografía y componentes base (icono, avatar, panel, portada)
  - Depende de: T001
- [x] T003 Pantallas rediseñadas (FR-001 a FR-005)
  - Depende de: T002
- [x] T004 Verificación: tipos, pruebas, compilación y navegador
  - Depende de: T003

## Notas de verificación (2026-11-29)

- `npm run typecheck`, `npm run build` y 51 pruebas en verde.
- Navegador: acceso, inicio, fondo, panel de aportar (cierre con Escape), integrantes y avisos a 390 px en claro; fondo en escritorio oscuro. Sin desplazamiento horizontal en la pantalla del fondo.
- Revisados después a 360 px: pedir dinero, registro y documento. La cifra de referencia ocupa una línea a 360 y 320 px.
