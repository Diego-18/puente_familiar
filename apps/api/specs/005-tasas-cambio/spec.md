# Especificación: Tasas de cambio de referencia

**ID de feature**: `005-tasas-cambio` · **Estado**: `implemented` · **Creada**: `2026-11-28` · **Módulos/áreas afectadas**: `exchange-rates` (nuevo), `common`

## Contexto

Los saldos del fondo se muestran en varias monedas para que cada integrante
vea su equivalencia. Esa equivalencia depende de una tasa que debe venir de una
fuente pública, con fecha conocida y sin pedir claves a la familia.

## Objetivos

- Tener tasas de referencia diarias para USD, EUR, COP, ARS, MXN y BRL.
- Que cada conversión indique de qué fecha y hora es la tasa usada.

## Fuera de alcance

- Operar en el mercado de divisas: la plataforma no compra ni vende monedas.
- Tasas intradía o cotizaciones de bancos específicos.
- Conversión como operación real de dinero.

## User scenarios & testing

### Historia 1 — Consultar la equivalencia de un monto (P1)

**Given** tasas cargadas hoy · **When** un integrante consulta 300 USD en COP · **Then** recibe el monto equivalente, la tasa usada y la fecha y hora de origen.

- Si no hay tasa para un par, la consulta responde error claro y no inventa un valor.

### Historia 2 — Operar con la última tasa disponible (P2)

**Given** la fuente no responde en la actualización de hoy · **When** un integrante consulta · **Then** recibe la última tasa guardada, marcada como desactualizada con su fecha.

## Requisitos funcionales

- **FR-001**: El sistema DEBE obtener tasas una vez al día desde `https://open.er-api.com/v6/latest/USD`, que no requiere clave.
- **FR-002**: El sistema DEBE guardar cada tasa con la fecha y hora de origen (`time_last_update_utc`) y la moneda base.
- **FR-003**: Las monedas admitidas DEBEN ser USD, EUR, COP, ARS, MXN y BRL. Cualquier otra se rechaza.
- **FR-004**: Las conversiones entre dos monedas DEBEN calcularse desde la base USD.
- **FR-005**: Una tasa con más de 48 horas DEBE marcarse como desactualizada en la respuesta.
- **FR-006**: Si la actualización falla, el sistema DEBE conservar la última tasa válida y registrar el fallo.
- **FR-007**: La respuesta DEBE incluir el texto de atribución "Rates By Exchange Rate API", con enlace a exchangerate-api.com.
- **FR-008**: El sistema NO DEBE exponer la fuente cruda de tasas. Solo expone conversiones calculadas, porque el proveedor prohíbe redistribuir los datos.

## Requisitos no funcionales

- **NFR-001**: Las peticiones a la fuente respetan sus límites de uso. Si responde `429`, se espera antes de reintentar.
- **NFR-002**: Las pruebas automatizadas usan una fuente simulada; no dependen de la red.

## Entidades y reglas de negocio

- **Tasa**: moneda base, moneda destino, valor, fecha y hora de origen, fecha de captura, estado (`vigente` o `desactualizada`).
- La tasa de una fecha pasada se conserva para que los aportes y retiros históricos puedan reconstruirse (`006`, `007`).

## Contrato HTTP

Se define en `plan.md` y `contracts/openapi.yaml`. Consulta de conversión (lectura) para cualquier usuario autenticado.

## Decisiones abiertas

- Ninguna. Fuente, monedas y frecuencia están confirmadas por el usuario (2026-11-28).

## Criterios de éxito

- **SC-001**: Las seis monedas tienen tasa disponible tras la primera actualización.
- **SC-002**: Ninguna conversión se muestra sin fecha de origen.
- **SC-003**: Si la fuente falla, la aplicación sigue funcionando con la última tasa marcada como desactualizada.
