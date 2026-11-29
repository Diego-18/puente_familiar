# packages/shared

Único paquete compartido del monorepo (R6).

## Contenido permitido

- Tipos TypeScript e interfaces de contrato.
- Enums de estados y constantes de protocolo.
- Esquemas de validación **de contrato**, si se generan desde OpenAPI.

## Contenido prohibido

- Lógica de negocio.
- Reglas financieras (ledger, permisos, aprobaciones, redondeo).
- Acceso a base de datos ni a la API.

## Regla

Compartir contratos, **no comportamiento**. Si dos módulos necesitan la misma
regla de negocio, debe vivir en un módulo de `apps/api`, no aquí.
