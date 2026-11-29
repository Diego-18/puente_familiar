# Índice de Specs — API

Registro de features en `apps/api/specs/<NNN-slug>/`. El campo `Estado` es un
espejo del encabezado de cada `spec.md`; ante divergencia, manda `spec.md`.
Ver [`README.md`](README.md) para el flujo y los estados.

| ID | Fecha | Slug | Descripción | Estado |
|---|---|---|---|---|
| `001-users-crud` | 2026-11-28 | `users-crud` | CRUD de usuarios: recurso de referencia del scaffold (FR-001…FR-010) | `implemented` |
| `002-auth` | 2026-11-28 | `auth` | Registro abierto, sesiones y acceso a `/users` solo para administradores (FR-001…FR-010) | `in-progress` |
| `003-database-persistence` | 2026-11-28 | `database-persistence` | Usuarios, credenciales y sesiones persistentes en PostgreSQL (Neon) con Prisma (FR-001…FR-006) | `implemented` |

**Próximo ID disponible: `004`.**
