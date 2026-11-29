# Orden de ejecución y ramas por spec

> **Documento histórico.** Plan de trabajo del 2026-11-28. Las specs que ordena ya
> figuran como `implemented`; el estado vigente está en el `INDEX.md` de
> [API](../apps/api/specs/INDEX.md) y [web](../apps/web/specs/INDEX.md).

**Fecha**: 2026-11-28 · **Base**: `QA` · **Estado de todas las specs**: `tasked` (listas para `/implement`).

Cada feature vive en su propia rama `feat/<ID>`, sale de `QA` **después** de que sus dependencias estén fusionadas, y se fusiona a `QA` por PR. Así ninguna rama depende de otra sin fusionar.

## Dependencias

| Spec | Workspace | Depende de |
| --- | --- | --- |
| `chore/web-vitest` (desviación §V, `002/T002`) | web | — |
| `009-documento-identidad-registro` | api | — |
| `005-tasas-cambio` | api | — |
| `004-fondos-roles` | api | `009` (T001; T033 usa `DocumentUsagePort`) |
| `006-aportes-saldos` | api | `004`, `005` |
| `007-retiros-aprobacion` | api | `004`, `005`, `006` |
| `008-historial-notificaciones` | api | `004`, `006`, `007` |
| `003-registro-documento-ui` | web | `009`, `chore/web-vitest` |
| `002-fondos-ui` | web | `004` a `008`, `chore/web-vitest` |

## Orden de ejecución

| # | Rama | Workspace | Spec | Motivo del orden |
| --- | --- | --- | --- | --- |
| 1 | `chore/web-vitest` | web | `002/T002` | Habilita las pruebas de la web sin tocar features. |
| 2 | `feat/009-documento-identidad-registro` | api | `009` | Sin dependencias; `004` y `003` la necesitan. |
| 3 | `feat/005-tasas-cambio` | api | `005` | Sin dependencias; `006` y `007` la necesitan. |
| 4 | `feat/004-fondos-roles` | api | `004` | Necesita `009` fusionada. |
| 5 | `feat/006-aportes-saldos` | api | `006` | Necesita `004` y `005`. |
| 6 | `feat/007-retiros-aprobacion` | api | `007` | Necesita `006`. |
| 7 | `feat/008-historial-notificaciones` | api | `008` | Necesita `007`. Último en la API. |
| 8 | `feat/003-registro-documento-ui` | web | `003` | Necesita `009` en la API. Puede ir antes de `002`. |
| 9 | `feat/002-fondos-ui` | web | `002` | Necesita todas las APIs de fondos. |

## Ramas: cómo crearlas

Para cada paso, desde `QA` ya actualizada y después de fusionar los pasos anteriores:

```powershell
git checkout QA
git pull
git checkout -b feat/009-documento-identidad-registro
```

Cada commit referencia su tarea (constitución §I), por ejemplo `feat(api): T002 columnas de documento en User`.

## Criterio para pasar al siguiente paso

Un paso se fusiona a `QA` solo cuando:

- `npm run test:all` en verde (`apps/api`), o `typecheck` y `build` en verde (`apps/web`).
- Todas sus tareas están marcadas `[x]`.
- Su spec pasa a `implemented` en su archivo y en el `INDEX.md` del workspace.

## Pendientes antes de empezar

- Cada spec se implementa con `/implement <workspace> <ID>` en su rama; las tareas usan los IDs `T0xx` de su spec.
- Los rangos de formato de documento por país (plan de `009`, D2) se confirman con la fuente oficial antes de producción.
