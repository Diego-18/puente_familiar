# Plan de implementación: Pantallas del fondo familiar

**ID de feature**: `002-fondos-ui` · **Spec**: [`spec.md`](spec.md) · **Fecha**: `2026-11-28`

## Contexto técnico

- Nuxt 4 + Vue 3 + Pinia en `apps/web/app/` (`pages/`, `components/`, `composables/`, `stores/`, `services/`).
- Consume la API de `004` a `008`. No crea endpoints (constitución §I). Contratos: `apps/api/specs/004-fondos-roles/contracts/openapi.yaml`, `005`, `006`, `007` y `008`.
- Ya existen `stores/auth.ts`, `services/auth.ts`, `composables/useSubmit.ts`, `components/FormErrors.vue` y el middleware `auth.global.ts` (de `001-auth-ui`).
- Scripts disponibles en `apps/web`: `typecheck` y `build`. No hay runner de pruebas.

## Constitution check

| Principio | Estado | Justificación |
| --- | --- | --- |
| I. SDD | ✅ | Spec validada; sin endpoints nuevos. |
| II. REST | ✅ | La web no define rutas HTTP. |
| III. Contratos | ✅ | Referencia los contratos de la API; no inventa tipos HTTP. |
| IV. Seguridad | ⚠️ | Ver *Complexity tracking*: la interfaz solo oculta acciones; la API valida. El documento no va en URL ni en `localStorage`. |
| V. Calidad | ⚠️ | Ver *Complexity tracking*: `apps/web` no tiene runner de pruebas. Se añade Vitest. |

## Investigación / decisiones

- **D1. Dinero como entero en la interfaz**: los montos llegan en centavos. El formato se hace con `Intl.NumberFormat` según la moneda, sin aritmética en punto flotante (R4).
- **D2. Clave de idempotencia por intento**: `useIdempotencyKey` genera un UUID (`crypto.randomUUID()`) al abrir el formulario de aporte, retiro o desembolso. Un reintento del mismo envío reutiliza la clave (R5). Si cambia el cuerpo, se genera otra.
- **D3. Sin datos sensibles en almacenamiento local**: nada del fondo se guarda en `localStorage` ni en la URL (NFR-003 de la spec). El estado vive en Pinia y se pierde al recargar.
- **D4. Permisos en la interfaz**: los botones se muestran según `permissions` que devuelve la API. El servidor vuelve a validar cada acción.
- **D5. Estimación frente a cifra final**: la pantalla de retiro muestra "estimado" hasta la aprobación; después muestra la tasa fijada (`007`, D1).
- **D6. Atribución de tasas**: cada pantalla con conversiones muestra el texto y el enlace que devuelve la API (`attribution`), sin texto fijo en el código (FR-007).
- **D7. Mobile-first** (NFR-001): una columna por debajo de 640 px; formularios con etiquetas visibles y foco visible.

## Modelo de estado (Pinia)

| Store | Estado | Acciones |
| --- | --- | --- |
| `stores/funds.ts` | lista de fondos, fondo actual, integrantes, permisos del usuario en el fondo | `loadFunds`, `loadFund`, `invite`, `updateMember`, `removeMember` |
| `stores/ledger.ts` | saldos, aportes, movimientos | `loadBalances`, `loadContributions`, `loadMovements` |
| `stores/withdrawals.ts` | solicitudes del fondo | `loadWithdrawals`, `request`, `decide`, `disburse` |
| `stores/notifications.ts` | avisos y contador de no leídos | `loadUnread`, `markRead` |

## Componentes, composables y páginas

- **Composables**: `useMoney` (D1), `useIdempotencyKey` (D2), `useSubmit` (ya existe; evita doble envío, FR-008), `useRateAttribution` (D6).
- **Componentes**: `BalanceCard` (saldo contable y de referencia con etiquetas distintas, FR-002, FR-003), `ReferenceEstimate` (leyenda de estimado, FR-004), `SimulatedBadge` (FR-006), `MaskedDocument`, `MemberList`, `MovementList`, `NotificationBell`, `FormErrors` (ya existe).
- **Páginas** (`app/pages/fondos/`):
  - `index.vue`: lista de fondos e invitaciones pendientes (FR-001).
  - `nuevo.vue`: crear fondo (Historia 1).
  - `[fundId]/index.vue`: detalle con saldos (Historia 2).
  - `[fundId]/aportar.vue`: aporte con moneda y monto (Historia 2).
  - `[fundId]/retiros/nuevo.vue`: solicitud con estimado (Historia 3).
  - `[fundId]/retiros/[withdrawalId].vue`: detalle; aprobar o rechazar solo con permiso (FR-005).
  - `[fundId]/integrantes.vue`: invitar por país, tipo y número; roles y permisos (FR-009).
  - `[fundId]/historial.vue`: movimientos filtrables (Historia 4).
  - `notificaciones.vue`: avisos y marcado de leído (Historia 4).

## Contratos

- No se crea ningún contrato nuevo. Esta feature consume `004` a `008`.
- Tipos compartidos: se definen en `packages/shared` solo si la API y la web los usan; los que son solo de la interfaz quedan en `app/`.

## Impacto en módulos existentes

- `001-auth-ui` (`pages/registro.vue`): el registro debe pedir país, tipo y número de documento, porque `009` lo exige. **Esta spec no lo cubre**: se necesita la spec web `003` antes de desplegar `009`.
- `stores/auth.ts` y `middleware/auth.global.ts`: se reutilizan sin cambios.

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
| --- | --- | --- | --- |
| R1. Confundir saldo de referencia con dinero disponible | Media | Alto | `BalanceCard` con etiquetas separadas y prueba de SC-002. |
| R2. Doble envío de un aporte o retiro | Media | Alto | `useSubmit` más clave de idempotencia (D2). |
| R3. La interfaz muestra acciones que la API rechaza | Media | Bajo | La API responde `403`; la interfaz muestra el motivo (FR-008). |
| R4. Registro desactualizado frente a `009` | Alta | Alto | Spec web `003` antes de desplegar `009`. |

## Estructura de archivos

```
apps/web/app/
├── pages/fondos/                       # páginas de la sección anterior
├── components/funds/                   # BalanceCard, ReferenceEstimate, SimulatedBadge, MaskedDocument, MemberList, MovementList
├── components/notifications/           # NotificationBell
├── composables/
│   ├── useMoney.ts
│   ├── useIdempotencyKey.ts
│   └── useRateAttribution.ts
├── stores/
│   ├── funds.ts
│   ├── ledger.ts
│   ├── withdrawals.ts
│   └── notifications.ts
└── services/
    ├── funds.ts                        # cliente HTTP, sin lógica de negocio
    ├── ledger.ts
    ├── withdrawals.ts
    ├── notifications.ts
    └── rates.ts
```

## Fases de implementación

1. Servicios HTTP y tipos.
2. Composables, con pruebas primero (`useMoney`, `useIdempotencyKey`).
3. Stores.
4. Componentes y páginas, en el orden de las historias de la spec.
5. Verificación: `npm run typecheck` y `npm run build`, más las pruebas de composables y stores.

## Complexity tracking

| Violación | Por qué se necesita | Alternativa rechazada | Validada por |
| --- | --- | --- | --- |
| §V. Calidad: `apps/web` no tiene runner de pruebas | Sin pruebas automatizadas, los FR de la interfaz no tienen verificación (constitución §V). | Verificar solo a mano: no cumple §V. | Agente (certeza ≥ 80 %). Se añade Vitest como dependencia de desarrollo de `apps/web`. |
| §IV. Seguridad: la interfaz oculta acciones que la API también valida | La interfaz debe mostrar solo lo que el usuario puede hacer. | Mostrar todo y dejar que la API rechace: peor experiencia y más errores. | Agente. La validación real está en la API (D4). |

## Verificación

- `npm run typecheck` y `npm run build` en `apps/web` en verde.
- Pruebas de `useMoney`, `useIdempotencyKey`, `useRateAttribution` y de los stores (Vitest).
- Recorrido manual de las tres historias con Carlos, María y Andrea en la demo.
- Revisión de que ningún dato del fondo aparece en la URL ni en `localStorage`.
