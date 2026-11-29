# Contribuir (flujo SDD)

Todo cambio de funcionalidad sigue Spec-Driven Development. El agente valida
spec, plan y tareas con autonomía, aplicando el umbral de confianza del 80 %
(constitución §VI). La constitución
(`../../.specify/memory/constitution.md`) prevalece sobre cualquier convención
informal.

## 1. Especificar

```
/specify  "añadir gestión de productos con ..."
```

Genera `specs/<NNN-slug>/spec.md` y su checklist. La spec describe comportamiento
observable: historias Given/When/Then, requisitos `FR-xxx` y criterios `SC-xxx`.
**Prohibido**: mencionar frameworks, tablas o rutas de archivo.

**Gate**: la spec no contiene tecnología, todos los criterios son medibles y las
ambigüedades con certeza ≥ 80 % tienen una decisión documentada con su fuente;
si la certeza baja del 80 %, se escala a intervención humana.

## 2. Planificar

```
/plan 001-products-crud
```

Genera `plan.md`, `research.md`, `data-model.md` y
`contracts/openapi.yaml`. El contrato HTTP se escribe **antes** que cualquier
controlador. Cada decisión registra alternativas rechazadas. Si algo viola la
constitución, se documenta en *Complexity Tracking*; con certeza ≥ 80 % se decide
con criterio documental y con < 80 % se escala a intervención humana.

**Gate**: el contrato tiene todos los endpoints, códigos de estado, esquemas y
ejemplos de error RFC 7807.

## 3. Descomponer tareas

```
/tasks 001-products-crud
```

Genera `tasks.md` con tareas atómicas `T001…`, marcador `[P]` para paralelas,
`Depende de:`, `Criterio de listo:` y ruta exacta del archivo. Cada `FR-xxx`
aparece citado en al menos una tarea. Orden: contrato/datos → núcleo → HTTP →
integración.

**Gate**: ninguna tarea de código precede a su contrato y su prueba.

## 4. Implementar

```
/implement 001-products-crud
```

Se ejecutan solo tareas pendientes, en orden, sin esperar aprobación humana por
tarea. Tras cada tarea se marca `[x]` y se corre `npm run typecheck`. El código
conforma el contrato: si hay divergencia, se corrige el código, no el contrato
sin revisión del plan.

**Gate final**: `npm run test:all` en verde; checklist completada; README
actualizado.

## Estilo de commits

```
feat(users): T006 añade normalización de email en UsersService
fix(api): T009 corrige cabecera Location en POST /users
docs(spec): T001 aclara caso de error 409 en la spec
```

## Antes de abrir un PR

- [ ] `npm run test:all` pasa.
- [ ] `specs/<ID>/tasks.md` no tiene tareas pendientes.
- [ ] `specs/<ID>/checklists/requirements.md` está completo.
- [ ] Swagger coincide con `specs/<ID>/contracts/openapi.yaml`.
- [ ] No hay secretos ni `.env` en el cambio.
