# Especificación: Fondos familiares, integrantes y roles

**ID de feature**: `004-fondos-roles` · **Estado**: `implemented` · **Creada**: `2026-11-28` · **Módulos/áreas afectadas**: `funds` (nuevo), `users`, `auth`

## Contexto

Las familias transfronterizas necesitan un fondo común que varias personas
administren y usen. Hoy el sistema solo tiene cuentas individuales. Esta
feature crea el contenedor (el fondo), quién participa en él y con qué
permisos. Los aportes, retiros e historial se especifican en `005` a `008`.

## Objetivos

- Que una persona cree un fondo, invite a su familia y defina quién puede hacer qué.
- Que un mismo usuario pueda tener roles distintos en fondos distintos.

## Fuera de alcance

- Registro de aportes, saldos y tasas (`005`, `006`).
- Solicitudes, aprobaciones y desembolsos (`007`).
- Historial y notificaciones (`008`).
- Reglas de aprobación entre varios administradores, aprobación por montos y límites preaprobados: quedan para después del MVP.
- Invitar por correo electrónico: se descarta por seguridad. La identificación de personas es por número de cédula.
- Verificar la cédula contra un registro oficial: en el MVP la cédula es un dato declarado (ver Decisiones abiertas).

## User scenarios & testing

### Historia 1 — Crear un fondo e invitar familiares (P1)

**Given** una cuenta autenticada · **When** crea un fondo con nombre y lo invita con el número de cédula de dos familiares · **Then** el fondo aparece en su lista, la persona creadora es administradora y las invitaciones quedan pendientes.

- Un invitado solo ve el fondo después de aceptar la invitación desde una cuenta cuya cédula coincide con la invitada.
- Una cédula sin cuenta registrada deja la invitación pendiente hasta que esa persona se registre con esa cédula y la acepte.
- Una cédula invitada que ya es integrante activo del fondo se rechaza.

### Historia 2 — Asignar roles y permisos (P1)

**Given** un fondo con administradora María · **When** María asigna a Andrea el rol de beneficiaria y a Carlos el de aportante · **Then** cada uno ve y hace solo lo que su rol permite.

- Una persona puede tener varios roles (por ejemplo, aportante y beneficiaria).
- Los permisos por rol son: aportar, solicitar retiros, aprobar retiros y consultar aportes individuales. Solo el administrador los cambia.

### Historia 3 — Proteger el control del fondo (P2)

- El fondo siempre tiene al menos un administrador. No se puede quitar el último.
- Un administrador no puede quitarse a sí mismo sin dejar otro administrador asignado.

## Requisitos funcionales

- **FR-001**: El sistema DEBE permitir crear un fondo con nombre y moneda base. En el MVP la moneda base es USD y no es editable.
- **FR-002**: El creador DEBE quedar como administrador del fondo.
- **FR-003**: El administrador DEBE poder invitar personas por su número de cédula (tipo y número de documento), con uno o más roles.
- **FR-004**: Una invitación DEBE poder aceptarse o rechazarse solo desde la cuenta cuya cédula coincide con la invitada. Puede cancelarse mientras esté pendiente.
- **FR-010**: Cada cuenta DEBE tener un documento de identidad registrado con tres datos: país emisor, tipo de documento y número. La combinación de los tres DEBE ser única en el sistema: un mismo documento solo puede estar asociado a una cuenta.
- **FR-011**: La cédula DEBE usarse solo para invitar y para identificar a la persona dentro del fondo. NO DEBE aparecer en URLs, en listados visibles para otros integrantes ni en registros de la aplicación. Para los demás integrantes se muestra enmascarada (solo los últimos dígitos).
- **FR-005**: Los roles posibles DEBEN ser aportante, administrador y beneficiario. Un integrante puede tener varios.
- **FR-006**: El administrador DEBE poder cambiar roles y permisos de cualquier integrante, excepto dejar el fondo sin administrador.
- **FR-007**: Un integrante DEBE poder ver la lista de integrantes del fondo al que pertenece, con sus roles.
- **FR-008**: Un integrante que no pertenece a un fondo NO DEBE poder ver sus datos ni sus movimientos. La respuesta DEBE ser `404`, sin revelar que existe.
- **FR-009**: El administrador DEBE poder retirar a un integrante del fondo. Sus aportes históricos se conservan y siguen asociados a él.

## Requisitos no funcionales

- **NFR-001**: Los permisos se validan en la API, no solo en la interfaz.
- **NFR-002**: Los cambios de rol y de membresía quedan registrados para el historial (`008`).

## Entidades y reglas de negocio

- **Fondo**: id, nombre, moneda base (`USD`), creado por, fecha de creación.
- **Membresía**: fondo, usuario, roles (conjunto), permisos (aportar, solicitar retiro, aprobar retiro, consultar aportes individuales), estado (`activa` o `retirada`).
- **Documento de identidad**: país emisor, tipo de documento, número. Único por combinación de los tres datos; cada cuenta tiene uno.
- **Invitación**: fondo, documento invitado (país, tipo y número), roles propuestos, estado (`pendiente`, `aceptada`, `rechazada`, `cancelada`), fecha de expiración.
- Un usuario solo puede tener una membresía activa por fondo.
- El permiso "aprobar retiro" solo puede asignarse al rol administrador.

## Contrato HTTP

Se define en `plan.md` y `contracts/openapi.yaml`. Convenciones de `CLAUDE.md`: prefijo `/api/v1`, errores RFC 7807, `{ data, meta }`, paginación `page`/`limit`.

## Decisiones abiertas

- **Número de administradores: resuelto por el usuario (2026-11-28).** Al menos uno; se permiten varios. Sustituye a «exactamente uno».
- **Cuenta sin documento: resuelto por el usuario (2026-11-28).** No puede crear un fondo; el alta se rechaza (`422`) pidiendo registrar el documento.

- **Documento de identidad en las cuentas.** Lo añade `009-documento-identidad-registro`, ya validada. Su implementación es prerrequisito de esta feature.
- **Documento transfronterizo: resuelto.** La cuenta guarda país, tipo y número (decisión del usuario, 2026-11-28). El catálogo de tipos por país está en `009`.
- **Verificación del documento: resuelto por el agente (certeza ≥ 80 %).** El usuario pidió identificar por documento, no verificar identidad. Una verificación contra registro oficial exige una fuente externa y queda fuera del MVP, como dice el alcance. Se documenta como límite conocido en `plan.md`.

## Criterios de éxito

- **SC-001**: Un fondo nuevo puede crearse, invitar a dos personas y asignarles roles en menos de cinco pasos desde la interfaz.
- **SC-002**: Ninguna persona fuera del fondo puede leer sus datos, verificado con pruebas de permisos.
- **SC-003**: No existe ningún estado del fondo sin administrador.
