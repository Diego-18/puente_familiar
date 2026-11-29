# Plan de tareas: [Título]

**ID de feature**: `NNN-slug` · **Plan**: [`plan.md`](../plan.md) · **Estado**: `tasked`

> Convención: `[ ]` pendiente · `[~]` en progreso/bloqueada (con nota) · `[x]`
> completada · `[P]` puede ejecutarse en paralelo · La ruta entre corchetes es el
> archivo a tocar. Los IDs `T0xx` son estables: no se reordenan aunque se agreguen
> tareas nuevas. Cada tarea lleva `Depende de:` y un `Criterio de listo:` verificable.
> Al completar la última tarea, actualizar el `Estado` de este archivo y de
> `spec.md` a `implemented` solo si `npm run test:all` pasa en verde.

## Fase 1: Contrato y datos

- [ ] T001 [P] Escribir el contrato HTTP en [contracts/openapi.yaml](../contracts/openapi.yaml)
  - Depende de: —
  - Archivo(s): `contracts/openapi.yaml`
  - Criterio de listo: el contrato incluye todos los endpoints, códigos y esquemas de error.
- [ ] T002 [P] Documentar el modelo de datos en [data-model.md](../data-model.md)
  - Depende de: —
  - Archivo(s): `data-model.md`
  - Criterio de listo: entidades, campos, invariantes e índices derivados de la spec.

## Fase 2: Núcleo

- [ ] T003 Definir el puerto de repositorio en [src/modules/<f>/<f>.repository.ts](../../src/modules/<f>/<f>.repository.ts)
- [ ] T004 Implementar el repositorio concreto en [..](../../src/modules/<f>/<f>.repository.ts)
- [ ] T005 [P] Pruebas unitarias del servicio en [..](../../src/modules/<f>/__tests__/<f>.service.spec.ts)
- [ ] T006 Implementar el servicio en [..](../../src/modules/<f>/<f>.service.ts)

## Fase 3: HTTP

- [ ] T007 [P] DTOs de request en [src/modules/<f>/dto/](../../src/modules/<f>/dto/)
- [ ] T008 [P] DTOs de respuesta en [..](../../src/modules/<f>/dto/)
- [ ] T009 Implementar el controlador en [..](../../src/modules/<f>/<f>.controller.ts)
- [ ] T010 Pruebas E2E en [test/<f>.e2e-spec.ts](../../test/<f>.e2e-spec.ts)

## Fase 4: Integración y cierre

- [ ] T011 Registrar el módulo en [src/app.module.ts](../../src/app.module.ts)
- [ ] T012 Actualizar [README.md](../../README.md) y el quickstart
- [ ] T013 Ejecutar `npm run test:all` en verde
- [ ] T014 Checklist de requisitos completada en [checklists/requirements.md](../checklists/requirements.md)
