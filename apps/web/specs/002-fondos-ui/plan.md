# Plan de implementación: Pantallas del fondo familiar

**ID de feature**: `002-fondos-ui` · **Spec**: [`spec.md`](spec.md) · **Fecha**: `2026-11-29`

## Contexto técnico

- Nuxt 4 + Vue 3 + Pinia en `apps/web`. El token de sesión vive en una cookie `httpOnly` (`001`): el navegador nunca llama a la API directamente.
- Contratos consumidos: `004` a `008` y `010`.

## Constitution check

| Principio | Estado | Justificación |
| --- | --- | --- |
| I. SDD | ✅ | Spec revisada antes del código. |
| II/III. Contratos | ✅ | Sin operaciones nuevas en la API; el servidor de la web solo las reenvía. |
| IV. Seguridad | ✅ | Lista cerrada de rutas reenviables; cuerpos solo JSON; cookie `sameSite=strict`. La API valida cada acción. |
| V. Calidad | ⚠️ | Ver *Complexity tracking*. |

## Decisiones

- **D1. Un solo reenvío** (`server/api/[...path].ts`) con lista cerrada (`server/utils/proxy.ts`). Alternativa rechazada: un archivo por operación (unas veinte copias iguales). `sessions` y `registrations` quedan fuera para que el token nunca llegue al navegador.
- **D2. Sin stores nuevos**: la pantalla del fondo carga sus datos con `useFund`. Nada se comparte entre pantallas salvo el contador de avisos (`useState`). Alternativa rechazada: cuatro stores para estado de una sola pantalla.
- **D3. Datos del fondo solo en el navegador** (`onMounted`): formato local de montos y fechas sin diferencias de hidratación (NFR-002).
- **D4. Dinero como entero**: se formatea y se lee en `app/utils/money.ts` sin coma flotante.
- **D5. Clave de idempotencia por intento**: la misma mientras no cambie el cuerpo; nueva tras un envío correcto (FR-008).
- **D6. Acciones según permisos** calculadas en `app/utils/funds.ts` (FR-005, FR-013).
- **D7. Atribución** desde la respuesta de la API (FR-007).
- **D8. Sin permisos de ver saldo de referencia**: si no hay tasas (`503`), se muestra solo el contable.

## Estructura de archivos

```
apps/web/
├── server/api/[...path].ts · server/utils/proxy.ts
├── shared/types/funds.ts
└── app/
    ├── utils/{money,funds,documents}.ts (+ __tests__)
    ├── services/funds.ts
    ├── composables/useFund.ts
    ├── components/{BalanceCard,ContributeForm,WithdrawForm,WithdrawalList,MovementList,DocumentFields}.vue
    └── pages/{index,avisos}.vue · pages/fondos/[fundId]/{index,integrantes}.vue
```

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Confundir referencia con dinero disponible | Un solo componente de saldo, siempre con la leyenda. |
| Doble envío | `useSubmit` más clave de idempotencia. |
| El reenvío expone rutas de más | Lista cerrada con pruebas. |

## Complexity tracking

| Violación | Por qué | Alternativa rechazada |
| --- | --- | --- |
| §V: sin pruebas automatizadas de componentes | La lógica verificable vive en `utils` con pruebas; las pantallas se comprueban en el navegador. | Añadir un runner de componentes: dependencia nueva sin pedirla. |

## Verificación

`npm run typecheck`, `npm test`, `npm run build` y recorrido en el navegador (360 px y escritorio) contra la API en memoria.
