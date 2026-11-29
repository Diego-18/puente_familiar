# Plan: Persistencia de cuentas y sesiones

## Enfoque

- Prisma 7 con `@prisma/adapter-pg` sobre Neon (PostgreSQL 17). Fuente:
  documentación oficial de Prisma (generador `prisma-client`, `moduleFormat = "cjs"`).
- Adaptadores Prisma de los puertos `USER_REPOSITORY`, `CREDENTIAL_REPOSITORY` y
  `SESSION_REPOSITORY`. Controladores sin cambios.
- Con `DATABASE_URL` se usa Prisma; sin ella, memoria. Obligatoria en producción.
- `DATABASE_URL` (con pool) para la aplicación; `DIRECT_URL` (directa) para las
  migraciones de la CLI.
- Correo único por restricción de base de datos; el adaptador traduce la violación
  a un error de dominio que el servicio convierte en `409`.
- Si falla el guardado de la credencial, el alta se compensa borrando el usuario.
  Una transacción entre dos puertos exigiría una capa nueva para un solo caso.
- Cliente generado en `src/generated/` (ignorado en git), creado antes de compilar y probar.
- Única fuente de migraciones: `apps/api/prisma/migrations` (R9).

## Complexity Tracking

La compensación no cubre la caída del proceso entre ambas escrituras; se acepta
hasta que exista una unidad de trabajo para los módulos de dinero.
