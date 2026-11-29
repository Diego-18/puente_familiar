# Reglas de negocio

Pendiente de escribir. Debe documentar, como mínimo:

- Moneda base del fondo y política de conversión de aportes (R3).
- Representación del dinero y redondeo (R4).
- Clave de idempotencia y límites transaccionales (R5).
- Máquina de estados de retiro: `DRAFT → PENDING → APPROVED → DISBURSED`,
  con `REJECTED` y `CANCELLED`, y quién puede cada transición (R8).
- Permisos por rol de `family_members`.

Fuente: [revisión de arquitectura](architecture-review.md).
