# Plan de tareas: Nombres visibles

**ID de feature**: `010-nombres-visibles` · **Plan**: [`plan.md`](plan.md) · **Estado**: `implemented`

- [x] T001 Pruebas unitarias y E2E de `name` y `fundName` (FR-001…FR-003)
  - Depende de: —
  - Archivo(s): `funds.service.spec.ts`, `test/members.e2e-spec.ts`, `test/invitations.e2e-spec.ts`
  - Criterio de listo: fallan antes de T002.
- [x] T002 Vistas en el servicio y campos en los DTOs
  - Depende de: T001
  - Archivo(s): `funds.service.ts`, `dto/index.ts`
  - Criterio de listo: T001 pasa.
- [x] T003 `npm run test:all`, documentación e índice
  - Depende de: T002
  - Criterio de listo: en verde.
