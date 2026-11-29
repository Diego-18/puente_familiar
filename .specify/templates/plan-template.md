# Plan de implementación: [Título]

**ID de feature**: `NNN-slug` · **Spec**: [`spec.md`](../spec.md) · **Fecha**: `YYYY-MM-DD`

## Contexto técnico

- Lenguaje / runtime: [..]
- Framework: [..]
- Persistencia: [..]
- Dependencias nuevas: [..]
- Convenciones existentes: [..]

## Constitution check

| Principio | Estado | Justificación |
| --- | --- | --- |
| I. SDD | ✅ / ⚠️ | [..] |
| II. REST | ✅ / ⚠️ | [..] |
| III. Contratos | ✅ / ⚠️ | [..] |
| IV. Seguridad | ✅ / ⚠️ | [..] |
| V. Calidad | ✅ / ⚠️ | [..] |

Si hay ⚠️, rellenar *Complexity Tracking*.

## Investigación / decisiones

- [Decisión]: [alternativas consideradas y motivo de la elegida] → `research.md`

## Modelo de datos

[Entidades, campos, tipos, índices] → `data-model.md`

## Contratos

- HTTP: `contracts/openapi.yaml`
- Mensajes / eventos: [si aplica]

## Impacto en módulos existentes

- [¿Toca módulos compartidos (`common`) o cambia un contrato que otro módulo
  consume? Si no aplica, indicarlo explícitamente.]

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
| --- | --- | --- | --- |
| [..] | Alta/Media/Baja | Alto/Medio/Bajo | [..] |

## Estructura de archivos

Para la API usa el árbol de abajo. Para la web, describe `components/`,
`composables/`, `stores/`, `pages/` y `services/` (cliente HTTP sin lógica de
negocio). `packages/shared` solo contiene tipos y contratos compartidos.

```
src/
└── modules/<feature>/
    ├── <feature>.module.ts
    ├── <feature>.controller.ts
    ├── <feature>.service.ts
    ├── <feature>.repository.ts
    ├── dto/
    └── __tests__/
```

## Fases de implementación

1. **Contrato y datos** — spec → OpenAPI → modelo.
2. **Núcleo** — repositorio + servicio + pruebas unitarias.
3. **HTTP** — controlador + DTOs + filtros + pruebas E2E.
4. **Integración** — registro del módulo, documentación, verificación final.

## Complexity tracking

| Violación | Por qué se necesita | Alternativa rechazada | Validada por (agente o humano) |
| --- | --- | --- | --- |
| — | — | — | — |
