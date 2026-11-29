# Especificación: Aportes y saldos del fondo

**ID de feature**: `006-aportes-saldos` · **Estado**: `implemented` · **Creada**: `2026-11-28` · **Módulos/áreas afectadas**: `contributions` (nuevo), `funds`, `exchange-rates`

## Contexto

El aportante envía dinero desde otro país al fondo familiar. El fondo necesita
registrar cada aporte con su origen y mostrar cuánto hay disponible. Como el
dinero del MVP es simulado (ver Decisiones), el registro es el centro de la
operación.

## Objetivos

- Registrar aportes de cualquiera de las seis monedas, con su equivalencia en USD.
- Mostrar el saldo contable del fondo y su equivalencia de referencia en otras monedas, sin confundirlos.

## Fuera de alcance

- Transferencia real de dinero o pasarela de pago (el MVP simula el aporte).
- Corrección de aportes ya registrados: se corrigen con una anulación registrada, no editando.
- Aportes recurrentes automáticos.

## User scenarios & testing

### Historia 1 — Registrar un aporte internacional (P1)

**Given** Carlos es aportante del fondo · **When** registra un aporte de 300 USD · **Then** el saldo contable del fondo sube 300 USD, el aporte queda a su nombre y aparece en el historial.

- Si el aporte es en EUR, se guarda el monto original y su equivalente en USD con la tasa de esa fecha.
- Un aporte de quien no es aportante del fondo se rechaza.

### Historia 2 — Ver el saldo en mi moneda (P1)

**Given** el fondo tiene 300 USD · **When** Andrea consulta el saldo en COP · **Then** ve el equivalente de referencia en COP, con la fecha de la tasa, y una nota de que es estimado y no un saldo convertido.

### Historia 3 — Corregir un error (P2)

**Given** un aporte registrado por error · **When** su aportante lo anula con motivo · **Then** el saldo baja, el aporte original queda visible como anulado y la anulación queda en el historial.

## Requisitos funcionales

- **FR-001**: Un aporte DEBE indicar fondo, aportante, monto, moneda (una de las seis), fecha y nota opcional.
- **FR-002**: Cada aporte DEBE guardar el monto original, su equivalente en USD y la tasa usada.
- **FR-003**: El sistema DEBE mostrar dos saldos y etiquetarlos de forma distinta:
  - **Saldo contable**: monto real disponible en USD.
  - **Saldo de referencia**: equivalencia del saldo contable en otra moneda, con la tasa y la fecha de origen.
- **FR-004**: El saldo de referencia NO DEBE presentarse como dinero disponible en esa moneda.
- **FR-005**: Un aporte registrado NO DEBE editarse. Las correcciones se hacen con una anulación con motivo.
- **FR-006**: Cada integrante DEBE ver sus propios aportes. Los aportes de otros se muestran solo si el rol tiene permiso de consultar aportes individuales.
- **FR-007**: El saldo contable DEBE ser igual a la suma de aportes válidos menos los retiros desembolsados (`007`).

## Requisitos no funcionales

- **NFR-001**: Los montos se guardan con precisión decimal, nunca con punto flotante.
- **NFR-002**: Cada aporte queda registrado en el historial (`008`).

## Entidades y reglas de negocio

- **Aporte**: id, fondo, aportante, monto original, moneda original, monto en USD, tasa usada, fecha de tasa, fecha del aporte, nota, estado (`válido` o `anulado`), motivo de anulación.
- Solo los roles con permiso de aportar pueden registrar aportes.
- El monto debe ser mayor que cero.

## Contrato HTTP

Se define en `plan.md` y `contracts/openapi.yaml`.

## Decisiones abiertas

- **Saldo contable en una sola moneda (USD).** El documento habla de saldo "en cada moneda". Para el MVP propongo una moneda base de contabilidad (USD) y el saldo de referencia en las demás. Un saldo por moneda exigiría decidir cómo se convierten los retiros, y lo dejo para después. **Confirmar con el usuario.**

## Criterios de éxito

- **SC-001**: Un aporte en cualquiera de las seis monedas se registra con su equivalente en USD.
- **SC-002**: El saldo contable coincide con la suma de movimientos válidos en pruebas automatizadas.
- **SC-003**: Ningún saldo de referencia aparece sin fecha de tasa.
