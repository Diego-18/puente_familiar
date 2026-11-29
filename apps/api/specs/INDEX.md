# Índice de Specs — API

Registro de features en `apps/api/specs/<NNN-slug>/`. El campo `Estado` es un
espejo del encabezado de cada `spec.md`; ante divergencia, manda `spec.md`.
Ver [`README.md`](README.md) para el flujo y los estados.

| ID | Fecha | Slug | Descripción | Estado |
|---|---|---|---|---|
| `001-users-crud` | 2026-11-28 | `users-crud` | CRUD de usuarios: recurso de referencia del scaffold (FR-001…FR-010) | `implemented` |
| `002-auth` | 2026-11-28 | `auth` | Registro abierto, sesiones y acceso a `/users` solo para administradores (FR-001…FR-010) | `in-progress` |
| `003-database-persistence` | 2026-11-28 | `database-persistence` | Usuarios, credenciales y sesiones persistentes en PostgreSQL (Neon) con Prisma (FR-001…FR-006) | `implemented` |
| `004-fondos-roles` | 2026-11-28 | `fondos-roles` | Fondos familiares, invitaciones, integrantes y roles por fondo (FR-001…FR-011) | `implemented` |
| `005-tasas-cambio` | 2026-11-28 | `tasas-cambio` | Tasas de referencia diarias (open.er-api.com) para USD, EUR, COP, ARS, MXN y BRL (FR-001…FR-008) | `implemented` |
| `006-aportes-saldos` | 2026-11-28 | `aportes-saldos` | Aportes internacionales, saldo contable y saldo de referencia (FR-001…FR-007) | `implemented` |
| `007-retiros-aprobacion` | 2026-11-28 | `retiros-aprobacion` | Solicitud, reserva, aprobación y desembolso simulado de retiros (FR-001…FR-009) | `implemented` |
| `008-historial-notificaciones` | 2026-11-28 | `historial-notificaciones` | Historial de movimientos de solo lectura y avisos dentro de la aplicación (FR-001…FR-007) | `implemented` |
| `009-documento-identidad-registro` | 2026-11-28 | `documento-identidad-registro` | Documento de identidad (país, tipo y número) en el registro y en las cuentas existentes (FR-001…FR-011) | `implemented` |
| `010-nombres-visibles` | 2026-11-29 | `nombres-visibles` | Nombre de cada integrante y del fondo en las invitaciones (FR-001…FR-003) | `implemented` |
| `011-perfil-propio` | 2026-11-29 | `perfil-propio` | Cambiar el nombre y la contraseña propios (FR-001…FR-006) | `implemented` |

**Próximo ID disponible: `012`.**
