# Especificación: Persistencia de cuentas y sesiones

**ID de feature**: `003-database-persistence` · **Estado**: `implemented` · **Creada**: `2026-11-28` · **Módulos/áreas afectadas**: `users`, `auth`, `common`

## Contexto

Cuentas, contraseñas y sesiones se guardan en memoria: cada reinicio las borra
(riesgo R-07 de la auditoría). El inicio de sesión necesita datos permanentes.

## Objetivos

- Que una cuenta creada siga pudiendo iniciar sesión tras reiniciar el sistema.

## Fuera de alcance

- Cambios en el contrato HTTP o en la web.
- Comprobar la base de datos en `/health/ready`.
- Pruebas automatizadas contra una base de datos real.

## User scenarios & testing

### Historia 1 — Conservar mi cuenta (P1)

**Given** una cuenta registrada · **When** el sistema se reinicia · **Then** inicio
sesión con las mismas credenciales, y una sesión vigente sigue siendo válida.

- Dos altas simultáneas con el mismo correo → una se crea y la otra recibe `409`.
- Si guardar la contraseña falla, la cuenta no queda creada a medias.
- Borrar un usuario elimina su contraseña y sus sesiones.

## Requisitos funcionales

- **FR-001**: El sistema DEBE conservar usuarios, credenciales y sesiones de forma permanente cuando hay base de datos configurada.
- **FR-002**: El sistema DEBE garantizar la unicidad del correo también ante peticiones concurrentes (`409`).
- **FR-003**: El sistema DEBE NO dejar cuentas sin contraseña si falla el registro.
- **FR-004**: El sistema DEBE eliminar credenciales y sesiones al borrar su usuario.
- **FR-005**: El sistema DEBE negarse a arrancar en producción sin base de datos configurada.
- **FR-006**: Sin base de datos configurada, fuera de producción, el sistema DEBE funcionar en memoria.

## Requisitos no funcionales

- **NFR-001**: Los datos de conexión solo viven en la configuración del entorno.
- **NFR-002**: Las pruebas automatizadas no dependen de infraestructura externa.

## Contrato HTTP

Sin cambios: siguen vigentes los de `001-users-crud` y `002-auth`.

## Entidades y reglas de negocio

Las de `002-auth`. El correo identifica de forma única a un usuario.

## Decisiones cerradas

- Se mantiene la autenticación propia y se persiste con Prisma: decisión del usuario (2026-11-28).
- Proyecto Neon nuevo y aislado (`hackaton30x`): decisión del usuario (2026-11-28).

## Criterios de éxito

- **SC-001**: `npm run test:all` finaliza en verde.
- **SC-002**: Registro, reinicio e inicio de sesión funcionan contra la base de datos.
