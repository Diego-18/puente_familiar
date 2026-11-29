# Spec Driven Development — API

Este directorio contiene el registro y los artefactos SDD de la API. Antes de
escribir código para una feature o un cambio no trivial, existe una spec que es
la fuente de verdad; el código se construye para satisfacerla.

La autoridad de las reglas es
[`.specify/memory/constitution.md`](../../../.specify/memory/constitution.md).
El resumen operativo está en [`CLAUDE.md`](../../../CLAUDE.md) y en el runbook
[`.claude/napkin.md`](../../../.claude/napkin.md).

## Estructura

```
apps/api/specs/
├── README.md                 # este archivo: flujo, estados y convivencia
├── INDEX.md                  # registro de IDs de features
├── modules/                  # specs "as-built" de módulos ya implementados
│   ├── auth.md
│   └── users.md
└── <NNN-slug>/               # una carpeta por feature nueva
    ├── spec.md               # QUÉ y POR QUÉ (sin tecnología)
    ├── plan.md               # CÓMO
    ├── tasks.md              # EN QUÉ ORDEN, con criterio de listo
    ├── contracts/openapi.yaml# fuente de verdad del contrato HTTP
    ├── data-model.md
    ├── research.md
    ├── checklists/requirements.md
    └── quickstart.md
```

Los artefactos viven junto a la API porque el contrato y su implementación se
mantienen en el mismo workspace. No se mueven a `docs/specs/` sin una decisión
documentada.

## ID de feature

Formato `NNN-slug` con `NNN` correlativo de tres dígitos, asignado por `/specify`
según el orden de creación y registrado en [`INDEX.md`](INDEX.md). Si más adelante
se unifica el registro con `apps/web`, se adopta un prefijo por app (`API-`,
`WEB-`); mientras tanto el formato actual es suficiente.

## Ciclo de vida de una spec

| Estado | Significa | Transición |
|---|---|---|
| `draft` | Spec escrita, sin validar | `/specify` |
| `validated` | Alcance validado por el agente con certeza ≥ 80 % y sin preguntas abiertas | Agente: editar `Estado` en `spec.md`; humano solo si escaló |
| `planned` | Existe `plan.md` y `contracts/openapi.yaml` | `/plan` (exige `validated`) |
| `tasked` | Existe `tasks.md` con tareas ejecutables | `/tasks` |
| `in-progress` | Hay al menos una tarea `[x]` o `[~]` | `/implement` |
| `implemented` | Todas las tareas están `[x]` y `test:all` pasa | `/implement` |
| `superseded` | Reemplazada por una spec más nueva | Agente, con justificación documentada |

El campo `Estado` de `spec.md` es la fuente de verdad; `INDEX.md` es un espejo.
Si divergen, se corrige el índice.

## Reglas de convivencia

- `contracts/openapi.yaml` se escribe **antes** que el controlador. Si Swagger y
  el contrato divergen, se corrige el código; solo se edita el contrato tras
  revisar el plan.
- `spec.md` no tiene campo `Autor`: la autoría vive en el historial de git.
- Las specs de `modules/` son baseline retroactivo: nacen `implemented`, sin
  `plan.md` ni `tasks.md`, y se leen antes de modificar ese módulo.
- Los fixes puntuales sin ambigüedad pueden saltar el ciclo (constitución §I),
  con el mismo umbral del 80 % (constitución §VI).

## Comandos

`/specify` → `/plan` → `/tasks` → `/implement`, con `/spec-status` para ver el
progreso. `/qa-review`, `/gen-test` y `/run-coverage` apoyan la verificación.
