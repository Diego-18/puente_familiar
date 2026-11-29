# Plan de tareas: Pantallas del fondo familiar

**ID de feature**: `002-fondos-ui` · **Plan**: [`plan.md`](plan.md) · **Estado**: `implemented`

- [x] T001 Pruebas de `money`, `funds` y `proxy` (FR-002, FR-005, FR-006, FR-008, FR-012, FR-013)
  - Depende de: —
- [x] T002 `app/utils/{money,funds}.ts`
  - Depende de: T001
- [x] T003 Reenvío del servidor y tipos
  - Depende de: T001
- [x] T004 `services/funds.ts` y `useFund`
  - Depende de: T002, T003
- [x] T005 Inicio: invitaciones, fondos y crear (FR-001, FR-011)
  - Depende de: T004
- [x] T006 Fondo: saldo, aportar, pedir, solicitudes y movimientos (FR-002 a FR-008)
  - Depende de: T004
- [x] T007 Integrantes: invitar, roles, retirar (FR-009, FR-010)
  - Depende de: T004
- [x] T008 Avisos y contador (Historia 4)
  - Depende de: T004
- [x] T009 Verificación: tipos, pruebas, compilación, navegador a 360 px y NFR-003
  - Depende de: T005, T006, T007, T008

## Notas de verificación (2026-11-29)

- `npm run typecheck`, `npm run build` y 49 pruebas en verde.
- Recorrido en navegador a 360 px contra la API en memoria: registro, crear fondo, invitar, aceptar, cambiar roles, aportar, pedir, aprobar, entregar, abrir aviso y registrar documento.
- No recorridos en el navegador: rechazar con motivo, cancelar solicitud o invitación, retirar integrante y «Ver más».
