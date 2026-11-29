# Investigación y decisiones: Fondos familiares, integrantes y roles

**ID de feature**: `004-fondos-roles` · **Plan**: [`plan.md`](plan.md) · **Fecha**: `2026-11-28`

Cada decisión indica la fuente que la respalda. Cuando la certeza es menor del 80 %
se escala a intervención humana; las decisiones de esta lista están por encima de ese umbral.

## D1. Módulo `funds` en lugar de `families`

- **Decisión**: el fondo, sus integrantes, roles e invitaciones viven en `modules/funds`.
- **Fuente**: `docs/architecture-review.md` §2.1 asigna miembros y permisos a `Families`; §1 y R1 limitan el número de módulos a seis.
- **Alternativa rechazada**: `families` para miembros y `funds` para el fondo. Duplicaría la pertenencia y obligaría a una consulta entre módulos en cada permiso.
- **Certeza**: ≥ 80 %. Se registra en *Complexity tracking*.

## D2. Permisos como banderas explícitas con valores por defecto por rol

- **Decisión**: cada membresía guarda cuatro banderas. Al asignar un rol se aplican estos valores, que el administrador puede cambiar después:

| Rol | canContribute | canRequestWithdrawal | canApproveWithdrawal | canViewIndividualContributions |
| --- | --- | --- | --- | --- |
| contributor | ✅ | — | — | — |
| beneficiary | — | ✅ | — | — |
| administrator | — | — | ✅ | ✅ |

  Si un integrante tiene varios roles, cada bandera toma el valor del rol que la concede.
- **Regla**: `canApproveWithdrawal` solo puede ser verdadero con el rol `administrator` (spec, Entidades; `data-model.md` lo impone con `CHECK`).
- **Al quitar el rol `administrator`** con `canApproveWithdrawal` activo, el servicio pone la bandera en falso y lo indica en la respuesta. Así la regla de la spec se cumple sin rechazar un cambio legítimo de roles.
- **Alternativa rechazada**: derivar los permisos del rol en cada lectura. La spec pide que el administrador "define" permisos, así que deben poder ajustarse por integrante.
- **Fuente**: spec, Historia 2 y Entidades; architecture-review §2.1 (los permisos viven con la membresía, no en un módulo aparte).

## D3. Cambios de estado de invitación con `PATCH`

- **Decisión**: `PATCH /invitations/{invitationId}` con `{ status }`. Aceptar, rechazar y cancelar son el mismo recurso con distinto estado.
- **Alternativa rechazada**: `POST /invitations/{id}/accept`. Usa un verbo en la URL, contra la constitución §II.
- **Fuente**: constitución §II (sustantivos, no verbos) y §II sobre `PATCH` como actualización parcial.

## D4. Invariante de administrador único con bloqueo de fila

- **Decisión**: quitar o degradar a un administrador, y retirar a un integrante, ocurren en una transacción que bloquea la fila del fondo con `SELECT … FOR UPDATE` y cuenta los administradores activos antes de confirmar.
- **Alternativa rechazada**: nivel de aislamiento `SERIALIZABLE`. Obliga a reintentar transacciones en la aplicación y no aporta nada más aquí.
- **Fuente**: architecture-review R5 (bloqueo de fila o transacción serializable para operaciones que cambian estado).

## D5. Invitación pendiente única con índice parcial en la base de datos

- **Decisión**: `UNIQUE (fund_id, country, document_type, document_number) WHERE status = 'pending'`, escrito en una migración SQL a mano.
- **Motivo**: comprobar antes de insertar deja una ventana de carrera (R3). El esquema de Prisma no declara índices parciales, así que la migración se escribe a mano.
- **Alternativa rechazada**: comprobar y luego insertar en la aplicación. Permite dos invitaciones simultáneas.
- **Fuente**: architecture-review R5 (la unicidad debe estar en la base de datos, no solo en código).

## D6. Vencimiento de invitación a los 30 días, evaluado de forma perezosa

- **Decisión**: `expires_at = created_at + 30 días`. Al responder o al listar, una invitación vencida pasa a `expired`. No hay proceso programado.
- **Motivo del valor**: la spec exige fecha de expiración pero no fija plazo. Treinta días cubren un intervalo razonable para que una familia responda sin que la invitación quede abierta indefinidamente.
- **Alternativas**: 7 o 14 días (demasiado cortos para familias que viven en distintos países); un proceso de limpieza (innecesario en el MVP).
- **Certeza**: ≥ 80 %. Valor de producto fijado por criterio del agente; el usuario puede cambiarlo en `plan.md` antes de `/tasks`.

## D7. Documento guardado en claro para poder resolver invitaciones

- **Decisión**: el documento se guarda normalizado y sin cifrar en `users` e `fund_invitations`. Hace falta compararlo para resolver una invitación.
- **Alternativa considerada**: HMAC del documento con un secreto del servidor. Protege contra una filtración de la base de datos, pero exige gestionar la clave y complica el mantenimiento en el MVP.
- **Riesgo aceptado**: una filtración de la base de datos expone los documentos. Se registra como deuda en `plan.md` → Riesgos y se revisa al cerrar el MVP.
- **Fuente**: constitución §IV (secretos solo en entorno; los datos personales no van a logs ni URLs).

## D8. Tabla de auditoría desde esta feature

- **Decisión**: `audit_events` de solo inserción, escrita en la misma transacción que cada cambio de fondo, membresía o invitación.
- **Motivo**: NFR-002 pide registrar los cambios de rol y membresía, y `008` necesita una fuente única para su historial.
- **Fuente**: architecture-review R8 (auditoría con actor, acción, entidad y valores antes/después desde el primer bloque).

## D9. Rechazar la aceptación de quien no tiene documento con `403` genérico

- **Decisión**: una cuenta sin documento que intenta aceptar recibe `403` con un mensaje que pide registrar el documento. No revela nada sobre la invitación.
- **Motivo**: la spec FR-006 de `009` prohíbe la aceptación sin documento. Un `403` sin datos de la invitación evita revelar si existe.
- **Fuente**: spec `009`, FR-006; spec `004`, FR-004.

## D10. `404` tanto para lo inexistente como para lo ajeno

- **Decisión**: un fondo, membresía o invitación fuera del alcance de la persona devuelve `404`, igual que si no existiera.
- **Fuente**: spec `004`, FR-008.

## Referencias

- Constitución: `.specify/memory/constitution.md` §I, §II, §III, §IV, §V, §VI.
- Arquitectura: `docs/architecture-review.md` §1, §2.1, §2.4 (R5), §2.7 (R8), §4.
- Esquema actual: `apps/api/prisma/schema.prisma` (modelos `User`, `Credential`, `Session`).
- Módulos as-built: `apps/api/specs/modules/users.md`, `apps/api/specs/modules/auth.md`.
