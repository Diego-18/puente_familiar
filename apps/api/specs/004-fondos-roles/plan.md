# Plan de implementación: Fondos familiares, integrantes y roles

**ID de feature**: `004-fondos-roles` · **Spec**: [`spec.md`](spec.md) · **Fecha**: `2026-11-28`

## Contexto técnico

- Lenguaje / runtime: TypeScript 5 (`strict`, CommonJS) sobre Node ≥ 20.
- Framework: NestJS 11 + Express 5 (`apps/api`).
- Persistencia: PostgreSQL (Neon) con Prisma 7 detrás de puertos de repositorio. Sin `DATABASE_URL` fuera de producción, adaptador en memoria.
- Dependencias nuevas: ninguna. Se usan `class-validator`, `class-transformer`, Prisma y el `AuthGuard` existente.
- Convenciones existentes: `ValidationPipe` global con `whitelist + forbidNonWhitelisted + transform`; `ParseUUIDPipe`; Problem Details RFC 7807 (`ProblemDetailsFilter`); colecciones `{ data, meta }`; `X-Request-Id`; módulo = controlador + servicio + repositorio (puerto) + DTOs + pruebas (constitución §V).
- Prerrequisito: `009-documento-identidad-registro` implementada. Añade a `users` las columnas de documento que esta feature consulta.

## Constitution check

| Principio | Estado | Justificación |
| --- | --- | --- |
| I. SDD | ✅ | `spec.md` validada (2026-11-28). Este plan precede a `tasks.md`. |
| II. REST | ✅ | Recursos en sustantivos plurales (`/funds`, `/invitations`). Los cambios de estado de una invitación usan `PATCH` sobre el recurso, no verbos en la URL. Códigos `201`/`204`/`404`/`409`/`422` según §II. Paginación `page`/`limit` en query. |
| III. Contratos | ✅ | `contracts/openapi.yaml` escrito antes que cualquier controlador. Los DTOs de respuesta son explícitos: documento enmascarado, nunca la entidad cruda. |
| IV. Seguridad | ✅ | El documento es dato personal: se enmascara en respuestas, no va en URLs ni en logs, y los mensajes de validación no repiten el valor (ver Riesgos R1). Permisos validados en el servidor (NFR-001). Denegación por defecto con `AuthGuard`. |
| V. Calidad | ✅ | Pruebas unitarias del servicio (≥ 80 % de cobertura), E2E por cada una de las 10 operaciones del contrato con al menos un caso de error. `test:all` en verde antes de `implemented`. |

No hay violaciones de constitución que requieran *Complexity Tracking*. Hay una desviación de nombre de módulo frente a la arquitectura, documentada abajo.

## Investigación / decisiones

Detalle completo, con alternativas rechazadas, en [`research.md`](research.md). Resumen:

- **Módulo `funds`, no `families`.** La arquitectura (`docs/architecture-review.md` §2.1) asigna miembros y permisos a `Families`. La spec modela fondo y membresía como una sola unidad. Se elige `funds`. Ver *Complexity tracking*.
- **Permisos como banderas explícitas, con valores por defecto por rol.** No se derivan en lectura: el administrador puede ajustarlos.
- **Cambios de estado de invitación con `PATCH /invitations/{id}`.** Evita verbos en la URL (constitución §II).
- **Invariante "siempre un administrador" con bloqueo de fila.** Se bloquea la fila del fondo con `SELECT … FOR UPDATE` dentro de la transacción (architecture-review R5).
- **Unicidad de invitación pendiente en base de datos.** Índice único parcial `WHERE status = 'pending'`, creado en una migración SQL manual, porque el esquema de Prisma no lo expresa.
- **Vencimiento de invitación: 30 días, evaluado al responder.** La spec pide "fecha de expiración" sin valor; 30 días es un valor de producto que el agente fija por criterio documental (certeza ≥ 80 %).

## Modelo de datos

Ver [`data-model.md`](data-model.md): tablas `funds`, `fund_members`, `fund_invitations`, `audit_events`, y las columnas de documento que añade `009` a `users`.

## Contratos

- HTTP: [`contracts/openapi.yaml`](contracts/openapi.yaml), OpenAPI 3.1.0, 10 operaciones.
- Mensajes / eventos: ninguno en esta feature. Los avisos de `008` leerán `audit_events`, sin que `004` los emita directamente.

## Impacto en módulos existentes

- **`users`**: lee el documento de la cuenta (añadido por `009`) para resolver invitaciones. No cambia su CRUD ni sus contratos.
- **`auth`**: reutiliza `AuthGuard` y `CurrentSession`. No cambia el registro ni las sesiones.
- **`common`**: se añade una utilidad de enmascarado de documentos (`common/utils/mask-document.ts`) y una de normalización. No se altera el pipeline HTTP. Se verifica que `ProblemDetailsFilter` no devuelva el valor de entrada en los errores de validación de documento (R1).
- **Contrato de `009`**: no cambia. `004` depende de que el documento exista; no lo escribe.

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
| --- | --- | --- | --- |
| R1. El número del documento se filtra en un error de validación (`errors[]` puede repetir el valor rechazado) o en un log | Alta | Alto | Validadores con mensaje fijo sin el valor; prueba E2E que busca el número completo en el cuerpo de cada error; el interceptor de logs no registra cuerpos. |
| R2. Dos aprobaciones o una desactivación concurrente dejan el fondo sin administrador | Media | Alto | Transacción con `SELECT … FOR UPDATE` sobre `funds`; prueba de concurrencia en E2E. |
| R3. Dos invitaciones pendientes simultáneas al mismo documento | Media | Medio | Índice único parcial en base de datos; el conflicto se traduce a `409`. |
| R4. Enumeración de fondos o invitaciones por IDs | Baja | Medio | IDs UUID v4; `404` tanto para inexistente como para ajeno (FR-008). |
| R5. Un documento cambia entre la invitación y su aceptación | Baja | Medio | La invitación guarda el documento; `009` FR-007 bloquea la corrección mientras haya invitación pendiente. |
| R6. Vencimiento no evaluado si nadie responde | Media | Bajo | Se evalúa al responder y al listar; no hace falta un proceso programado en el MVP. |
| R7. Límite conocido: el documento se declara, no se verifica | Alta | Medio | Aceptado y documentado en la spec. Una verificación oficial queda para después del MVP. |

## Estructura de archivos

```
apps/api/src/
├── common/utils/
│   ├── mask-document.ts              # enmascarado: solo últimos 4 caracteres
│   └── normalize-document.ts         # quita espacios, puntos y guiones; mayúsculas
└── modules/funds/
    ├── funds.module.ts
    ├── funds.controller.ts           # GET/POST /funds, GET /funds/:fundId
    ├── members.controller.ts         # /funds/:fundId/members[/:memberId]
    ├── invitations.controller.ts     # /funds/:fundId/invitations, /invitations[/:invitationId]
    ├── funds.service.ts              # reglas: administrador único, permisos, invitaciones, vencimiento
    ├── funds.repository.ts           # puertos FUND_REPOSITORY, MEMBER_REPOSITORY, INVITATION_REPOSITORY, AUDIT_REPOSITORY
    ├── prisma-funds.repository.ts    # adaptador Prisma con transacciones y FOR UPDATE
    ├── in-memory-funds.repository.ts # adaptador de memoria, mismo puerto
    ├── dto/                          # request con class-validator; response explícita
    └── __tests__/
        ├── funds.service.spec.ts     # unitarias: una por FR
        ├── funds.e2e-spec.ts         # una suite por operación, con caso de error
        └── funds.concurrency.e2e-spec.ts
apps/api/prisma/migrations/<timestamp>_funds_roles/migration.sql   # tablas + índice parcial
```

La migración con el índice parcial se escribe a mano y se añade a la migración generada por Prisma.

## Fases de implementación

1. **Contrato y datos**: confirmar que `009` está implementada. Modelo Prisma y migración. Contrato ya escrito.
2. **Núcleo**: puertos, adaptadores (memoria y Prisma), servicio y pruebas unitarias por FR.
3. **HTTP**: controladores, DTOs, enmascarado y pruebas E2E por operación, incluidas las de concurrencia.
4. **Integración**: `FundsModule` en `AppModule`; paridad de Swagger con el contrato; seed reproducible para la demo (Carlos, María y Andrea con documentos de prueba y un fondo con invitaciones pendientes).

## Complexity tracking

| Violación | Por qué se necesita | Alternativa rechazada | Validada por (agente o humano) |
| --- | --- | --- | --- |
| Módulo `funds` en lugar de `families` (`docs/architecture-review.md` §2.1 asigna miembros a `Families`) | La spec modela fondo y membresía como una sola unidad: un integrante pertenece a un fondo. Separarlos obligaría a un módulo que solo guarda una referencia al fondo y a una doble consulta en cada permiso. | Módulo `families` para miembros y `funds` para el fondo: rechazada por duplicar la pertenencia y la validación de permisos. | Agente (certeza ≥ 80 %). Revisar al cerrar el MVP si el límite de seis módulos sigue siendo válido. |

## Revisiones durante la implementación (2026-11-28)

| Cambio | Motivo | Validado por |
| --- | --- | --- |
| Se permiten varios administradores; solo se impide quedar sin ninguno | La spec decía «exactamente uno» y plan, modelo y T018 «al menos uno» | Usuario |
| Crear un fondo sin documento responde `422` | El contrato exige documento en cada integrante | Usuario |
| Migración y pruebas de base en Neon | Docker no disponible | Usuario |
| Puertos bajo un único token `FUND_STORE` | Comparten transacción y bloqueo de fila | Agente |
| `DELETE /users/{id}` responde `409` si la cuenta tiene registros en fondos; se añade a su contrato (`001`) | `ON DELETE RESTRICT` del modelo de datos habría producido un `500`. Sustituye a «no cambia su CRUD ni sus contratos» | Agente |
| `FundsStoreModule` aparte | `users` consulta los fondos sin crear un ciclo entre módulos | Agente |
| El vencimiento automático no genera evento de auditoría | No tiene actor y no es un cambio de rol ni de membresía (NFR-002) | Agente |
| Quitar un rol retira solo sus permisos; añadirlo los activa | Concreta D2 sin perder ajustes del administrador | Agente |
| E2E en `apps/api/test/` y seed en `src/seed/` | Convención del repo; en `src/modules` los apoyos entrarían al build | Agente |

Pendiente: declarar `DEMO_PASSWORD` en `apps/api/.env.example` (constitución §IV); la
sesión del agente no tiene acceso a ese archivo.

## Verificación

- `npm run test:all` en `apps/api/` en verde (typecheck, lint, unitarias, E2E, build).
- Cobertura ≥ 80 % en `funds.service.ts`.
- Una prueba por FR en el servicio, con el número de FR en el nombre del caso.
- E2E: una suite por operación del contrato, cada una con un caso de error.
- Concurrencia: dos aprobaciones de desactivación simultáneas sobre el último administrador dejan siempre al menos uno.
- Privacidad: una prueba recorre cuerpos de respuesta y de error y verifica que el número completo no aparece.
- Paridad: el Swagger generado y `contracts/openapi.yaml` describen las mismas rutas y códigos.
