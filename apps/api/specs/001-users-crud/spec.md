# Especificación: Gestión de usuarios (CRUD)

**ID de feature**: `001-users-crud` · **Estado**: `implemented` · **Creada**: 2026-11-28 · **Módulos/áreas afectadas**: `users`, `common`

## Contexto

La API base necesita un recurso de referencia que demuestre, de extremo a extremo,
las convenciones REST y el flujo SDD del proyecto. Sin un recurso concreto, las
reglas de la constitución quedan abstractas y no pueden verificarse con pruebas.
El recurso elegido es `User`: es simple, universal y suficiente para ejercitar
validación, conflictos de negocio, paginación, idempotencia y errores.

## Objetivos

- Permitir crear, listar, consultar, reemplazar, actualizar parcialmente y
  eliminar usuarios de forma predecible y conforme a HTTP.
- Servir de plantilla reproducible para cualquier módulo futuro del proyecto.
- Demostrar trazabilidad completa: requisito → tarea → código → prueba.

## Fuera de alcance

- Autenticación, autorización y gestión de contraseñas.
- Persistencia permanente (se usa un repositorio en memoria intercambiable).
- Envío de correos, avatares y operaciones en lote.
- Soft-delete e historial de cambios.

## User scenarios & testing

### Historia 1 — Crear un usuario (P1)

**Como** cliente de la API, **quiero** registrar un usuario con email y nombre,
**para** poder gestionarlo posteriormente.

- **Given** que no existe un usuario con `email=ana@example.com`
  **When** envío `POST /api/v1/users` con `{ "email": "ana@example.com", "name": "Ana López" }`
  **Then** recibo `201`, el cuerpo contiene el usuario con `id` UUID v4 y `role=member`,
  y la cabecera `Location` apunta a `/api/v1/users/{id}`.
- **Aceptación (error)**: si el email ya existe → `409` con `type=about:blank` y
  `title=Conflict`, sin crear un segundo registro.
- **Aceptación (validación)**: si el email no es válido o el nombre tiene menos de
  2 caracteres → `422` con `errors[]` indicando campo y mensaje.

### Historia 2 — Listar usuarios con paginación y filtros (P1)

**Como** cliente, **quiero** listar usuarios paginados y filtrables, **para**
mostrarlos en una interfaz sin cargar toda la colección.

- **Given** existen 25 usuarios
  **When** envío `GET /api/v1/users?page=2&limit=10`
  **Then** recibo `200` con `data` de 10 elementos y
  `meta = { page: 2, limit: 10, total: 25, totalPages: 3 }`.
- **When** envío `GET /api/v1/users?role=admin&search=ana`
  **Then** solo se devuelven usuarios que cumplen ambos filtros.
- **Aceptación (límite)**: `limit=101` → `422`; `page=0` → `422`.

### Historia 3 — Consultar un usuario (P1)

- **Given** el usuario `id` existe · **When** `GET /api/v1/users/{id}` ·
  **Then** `200` con el documento del usuario.
- **Aceptación (error)**: `id` con formato no UUID → `400` (sintaxis inválida en la ruta);
  UUID inexistente → `404`.

### Historia 4 — Reemplazar un usuario (P2)

- **Given** el usuario existe · **When** `PUT /api/v1/users/{id}` con la
  representación completa (`email`, `name`, `role`) · **Then** `200` con el
  resultado; los campos omitidos se consideran error de validación.
- Repetir la misma petición produce el mismo estado (idempotencia).

### Historia 5 — Actualizar parcialmente un usuario (P1)

- **When** `PATCH /api/v1/users/{id}` con `{ "name": "Ana Martín" }` ·
  **Then** `200` con solo ese campo modificado; `email` y `role` se conservan.
- **Aceptación (validación)**: cuerpo vacío o con propiedades desconocidas → `422`.

### Historia 6 — Eliminar un usuario (P2)

- **Given** el usuario existe · **When** `DELETE /api/v1/users/{id}` ·
  **Then** `204` sin cuerpo. Una segunda llamada → `404`.

## Requisitos funcionales

- **FR-001**: El sistema DEBE exponer `POST /api/v1/users` que cree un usuario y
  devuelva `201` con cabecera `Location`.
- **FR-002**: El sistema DEBE garantizar que `email` sea único (insensible a
  mayúsculas) y devolver `409` en caso de duplicado.
- **FR-003**: El sistema DEBE exponer `GET /api/v1/users` con paginación
  (`page`, `limit`), búsqueda por texto (`search`) y filtro por `role`.
- **FR-004**: El sistema DEBE exponer `GET /api/v1/users/{id}` y devolver `404`
  si no existe.
- **FR-005**: El sistema DEBE exponer `PUT /api/v1/users/{id}` como reemplazo
  completo e idempotente.
- **FR-006**: El sistema DEBE exponer `PATCH /api/v1/users/{id}` como
  actualización parcial, rechazando cuerpos vacíos y campos desconocidos.
- **FR-007**: El sistema DEBE exponer `DELETE /api/v1/users/{id}` con respuesta
  `204` sin cuerpo.
- **FR-008**: El sistema DEBE validar toda entrada y devolver `422` con
  `errors[]` cuando falle.
- **FR-009**: El sistema DEBE devolver todos los errores como Problem Details
  (RFC 7807) e incluir `X-Request-Id` en cada respuesta.
- **FR-010**: El sistema DEBE asignar `role=member` por defecto y mantener
  `createdAt`/`updatedAt` en formato ISO-8601.

## Requisitos no funcionales

- **NFR-001**: Toda respuesta válida incluye `X-Request-Id`; los datos sensibles
  nunca aparecen en logs ni en respuestas.
- **NFR-002**: El módulo se programa contra un puerto `UserRepository`, de modo
  que sustituir el almacenamiento en memoria por una BD no cambie controlador ni
  servicio.
- **NFR-003**: Cobertura ≥ 80 % en `UsersService` y E2E para los 6 endpoints.

## Entidades y reglas de negocio

- **User**: `id` (UUID v4, generado por el sistema), `email` (único, normalizado
  a minúsculas), `name` (2–100 caracteres), `role` (`admin | member`),
  `createdAt`, `updatedAt`.
- El `id` es inmutable; `createdAt` nunca se modifica; `updatedAt` se actualiza
  en `PUT` y `PATCH` pero no en `DELETE`.

## Señales de ambigüedad

- **¿PUT o PATCH para actualizar?** Se incluyen ambos con semánticas distintas
  (FR-005 y FR-006). Se asume que el cliente elige según necesite reemplazo o
  modificación parcial.
- **¿Código para validación, 400 o 422?** Se asume `422` por ser más preciso con
  errores semánticos de cuerpo, manteniendo `400` para sintaxis malformada.
- **¿Persistencia?** Se asume almacenamiento en memoria para la estructura base;
  el puerto permite sustituirlo sin tocar capas superiores.

## Criterios de éxito

- **SC-001**: Los 6 endpoints responden según el contrato OpenAPI en pruebas E2E.
- **SC-002**: 100 % de los `FR-xxx` cubiertos por al menos una prueba.
- **SC-003**: `npm run test:all` finaliza en verde.
- **SC-004**: Un nuevo módulo puede copiarse desde `users/` y adaptarse sin
  modificar infraestructura transversal.
