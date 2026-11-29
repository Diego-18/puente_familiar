# Revisión de arquitectura y guardrails para futuras specs

> **Contexto (2026-11-29):** la revisión es anterior a la implementación. Las
> reglas siguen como guía; para el estado actual ver
> [`architecture.md`](architecture.md) y [`business-rules.md`](business-rules.md).

> Documento de referencia, no bitácora. Se lee **antes de `/specify`**.
> Originado de la propuesta de arquitectura compartida el 2026-11-28.
> Las reglas marcadas con **R** son restricciones que toda spec/plan/tarea debe
> respetar. Si una se va a romper, hay que justificarla en
> `plan.md → Complexity Tracking` y aprobarla explícitamente antes de escribir código.
> Las normas generales del repositorio están en
> [`.specify/memory/constitution.md`](../.specify/memory/constitution.md); este
> documento solo añade las reglas del dominio financiero.

---

## 1. Veredicto


| Se mantiene | Por qué |
| --- | --- |
| Monolito modular, no microservicios | 4 bloques funcionales y una demo end-to-end; los microservicios solo añaden latencia, despliegues y debugging. |
| Ledger inmutable en vez de campo `balance` | Es la decisión más importante: da trazabilidad contable y evita inconsistencias multidivisa. |
| `APPROVED` ≠ `DISBURSED` | Permite simular el desembolso sin falsear el estado financiero. |
| Pagos y FX simulados | No depender de proveedores externos es la diferencia entre terminar y no terminar. |
| Permisos validados en backend | El frontend esconde botones; la regla debe vivir en el servidor. |
| Idempotencia y tasas con fecha/fuente | Correcto, pero falta definir el mecanismo (ver R4 y R6). |

---

## 2. Correcciones a la propuesta original

### 2.1 Módulos: de 10 a 6

La lista original tenía 10 módulos, pero el flujo de retiro mencionaba un
*«Permissions Module»* que no estaba en la lista, y `family_members` ya guarda
roles y permisos: tener un módulo aparte duplicaría la fuente de verdad.

| Propuesta original | MVP recomendado |
| --- | --- |
| Auth + Users | `Auth` (incluye el perfil del usuario) |
| Families + Permissions | `Families` (miembros, roles y permisos) |
| Funds + Contributions + Transactions | `Funds` (fondo y ledger de movimientos) |
| Withdrawals + Approvals | `Withdrawals` (solicitud, aprobación y desembolso como estados) |
| Currencies | `Rates` (tasas simuladas, un único servicio de conversión) |
| Notifications | `Notifications` (outbox + toast en UI, sin proveedor) |

> **R1 — Límite de módulos.** `Approvals` como módulo independiente se pospone:
> en el MVP es un estado de `Withdrawals` más una tabla de auditoría.
> Cada módulo nuevo debe poder justificar por qué no cabe en uno de los seis.

### 2.2 El ledger debe quedar definido

«Débito y crédito» puede significar dos cosas distintas:

- **Partida simple**: cada movimiento tiene dirección (`CREDIT` / `DEBIT`), monto y
  moneda. Suficiente para este caso.
- **Partida doble**: cada operación genera dos líneas equilibradas. Con
  multidivisa obliga a tratar diferencias de cambio; demasiado para una hackathon.

> **R2 — Ledger append-only, partida simple.** Campos mínimos de cada línea:
> `amount_minor` (entero), `currency`, `direction`, `rate_applied`, `source`,
> `reference_type`, `reference_id`, `idempotency_key`, `created_at`.
> El saldo disponible se deriva por `(fund_id, currency)`. Si se crea una tabla
> `balances` para velocidad, es una **proyección actualizada en la misma
> transacción**, nunca la fuente de verdad. Ninguna línea se actualiza ni se borra.

> **R3 — Política de moneda del aporte (decisión pendiente).** Hay que elegir y
> escribirlo en la spec: ¿un aporte en moneda extranjera se convierte al ingreso
> y se guarda en la moneda base del fondo, o se mantiene en su moneda original?
> Mezclar ambas sin regla explícita produce saldos distintos con los mismos datos.

### 2.3 Dinero y redondeo

> **R4 — Nunca `float`.** Montos en unidades menores (`amount_minor`, entero) o
> `Decimal` de Prisma con precisión explícita. Las tasas con suficientes decimales
> y `as_of` + `source = 'SIMULATED'`. La spec debe fijar cuándo se redondea (¿al
> convertir? ¿al sumar?) y quién absorbe la diferencia.

### 2.4 Idempotencia y concurrencia

Es el riesgo más alto de la propuesta: decir «idempotencia» sin mecanismo no
protege de un doble aporte ni de una doble aprobación.

> **R5 — Mecanismo obligatorio.** `idempotency_key` con **UNIQUE en base de
> datos** (no solo validación en código). Toda operación que mueve dinero corre
> en una transacción con bloqueo de la fila del fondo (`SELECT … FOR UPDATE`) o
> transacción serializable. Las transiciones de estado son **condicionales**
> (`WHERE status = 'PENDING'`) para que dos aprobaciones simultáneas no pasen
> ambas. La proyección de saldo se actualiza dentro de esa misma transacción.

### 2.5 Monorepo más ligero

`packages/contracts`, `packages/types` y `packages/config` son tres paquetes antes
de la primera feature. Como solo se compartirán tipos y contratos (no lógica),
basta **un único `packages/shared`**, o generar el cliente desde el OpenAPI.

> **R6 — Un solo paquete compartido.** `packages/shared` contiene tipos y contratos;
> nunca lógica de negocio ni reglas financieras. Si se mantuvieron tres paquetes,
> hay que resolver build order, watch mode y resolución de paths en Nuxt y Nest:
> tiempo que no se recupera en una hackathon.

### 2.6 Despliegue y CORS

> **R7 — Simplicidad de entornos.** Para la demo, una sola plataforma para web y
> API (Railway/Render) más Postgres administrado, o Docker Compose local. Si se
> usa Neon/Supabase con pooler, Prisma necesita URL de pool para runtime y URL
> directa para migraciones. `CORS_ORIGINS` se fija explícitamente; nunca `*` en
> producción.

### 2.7 Lo que falta para que la demo se vea funcional

> **R8 — Auditoría, seed y máquina de estados desde el primer bloque.**
> - Tabla de auditoría con `actor_id`, `action`, `entity`, `before/after`: en una
>   demo financiera, mostrar quién aprobó qué suma da valor.
> - Seed reproducible del flujo completo (Carlos aporta → María administra →
>   Andrea solicita → María aprueba → Andrea ve el desembolso simulado). Sin él,
>   cada integrante ve un estado distinto.
> - Máquina de estados documentada: `DRAFT → PENDING → APPROVED → DISBURSED`, con
>   `REJECTED` y `CANCELLED`, y reglas claras de transición (¿autorización propia?).
> - Pruebas del ledger y de la máquina de estados: es donde un bug sale caro.
>   Con SDD, spec y contratos existen **antes** que el código.

### 2.8 Detalle de ubicación de migraciones

> **R9 — Una sola fuente de migraciones.** Prisma genera sus migraciones en
> `apps/api/prisma/migrations`. No mantener otra copia en
> `infrastructure/database/migrations`; esa carpeta solo guarda seeds o scripts
> de apoyo.

---

## 3. Qué NO implementar en el MVP

- Microservicios independientes.
- Kafka o RabbitMQ.
- Kubernetes.
- Hexagonal llevado al extremo.
- Event sourcing completo.
- Integraciones reales con múltiples proveedores financieros.
- Conversión real de dinero sin proveedor habilitado.

## 4. Qué SÍ implementar desde el comienzo

- Validación de permisos en backend.
- Registro auditable de movimientos (ledger).
- Transacciones de base de datos.
- Control de estados de solicitudes.
- Idempotencia en operaciones financieras.
- Tasas de cambio con fecha y fuente.
- Datos simulados claramente identificados.

> **R10 — Seguridad no diferible.** Es una solución financiera: no dejar la
> validación de permisos ni la trazabilidad «para después».

---

## 5. Secuencia recomendada

Los cuatro bloques funcionales están bien, pero este orden garantiza demo
end-to-end antes de pulir:

1. **Cimientos** — familia, miembros, roles, fondo, ledger y seed. Sin esto no hay demo.
2. **Aportes** — entrada de dinero con idempotencia y conversión simulada.
3. **Retiros** — solicitud → aprobación → desembolso simulado, con máquina de estados y transacciones.
4. **Experiencia** — dashboard, historial, notificaciones y despliegue.

Antes del bloque 1, en modo SDD: **ERD + contratos REST + tabla de estados**.
Es el paso que evita que cada integrante implemente una interpretación distinta
del negocio.

---

## 6. Cómo encaja con el scaffold existente

El scaffold NestJS en `apps/api/` ya resuelve las preocupaciones transversales:
RFC 7807, validación estricta, configuración validada con Zod, `X-Request-Id`,
health checks, Swagger y el flujo SDD con contrato OpenAPI anterior al código.

Los módulos de negocio entran como **nuevas features SDD**, reutilizando esa
base, sin rehacer la infraestructura:

| Feature | ID sugerido |
| --- | --- |
| Familias, miembros y roles | `002-families` |
| Fondo y ledger | `003-funds-ledger` |
| Aportes | `004-contributions` |
| Retiros, aprobaciones y desembolsos | `005-withdrawals` |
| Tasas simuladas | `006-rates` |
| Notificaciones | `007-notifications` |

> ⚠️ El scaffold actual tiene persistencia **en memoria** y el recurso de
> ejemplo es `Users`. Al pasar a PostgreSQL con Prisma se cambia el proveedor
> del repositorio, no el controlador ni el servicio. La feature `001-users-crud`
> se conserva como referencia de estilo.

---

## 7. Checklist para cada nueva spec

Antes de marcar `/specify` como terminado, confirmar:

- [ ] ¿La spec describe comportamiento observable sin tecnología?
- [ ] ¿Se definió la moneda del fondo y la política de conversión (R3)?
- [ ] ¿Se fijó la representación del dinero y el redondeo (R4)?
- [ ] ¿Se describió la clave de idempotencia y la transacción (R5)?
- [ ] ¿Se listó la máquina de estados y quién puede cada transición (R8)?
- [ ] ¿Se indicó qué datos son simulados y con qué `source`?
- [ ] ¿El contrato OpenAPI se escribió antes que el controlador?
- [ ] ¿Hay seed reproducible para la demo de esta feature?
- [ ] ¿Se revisó este documento y la constitución?
