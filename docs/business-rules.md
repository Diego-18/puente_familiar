# Reglas de negocio

Resumen de lo que aplica hoy la API. El detalle y el porqué están en las specs
`004` a `009` de [`apps/api/specs`](../apps/api/specs/INDEX.md).

## Identidad

- El registro exige país, tipo y número de documento. Las respuestas solo muestran
  los últimos cuatro caracteres.
- Sin documento no se puede crear un fondo ni aceptar o rechazar invitaciones.
- Los formatos por país deben confirmarse con la fuente oficial antes de un uso real.

## Fondos y roles

- Moneda base del fondo: **USD**.
- Quien crea el fondo queda con el rol de administración.
- Se invita por documento; la invitación caduca a los 30 días.
- No se puede dejar un fondo sin administración activa.

| Rol (nombre en la web) | Permisos que concede |
|---|---|
| `contributor` (Aporta) | Aportar |
| `beneficiary` (Recibe dinero) | Solicitar retiros |
| `administrator` (Administra) | Aprobar retiros y ver los aportes de cada integrante |

Los permisos pueden ajustarse por integrante; aprobar retiros solo puede asignarse
a quien administra.

## Dinero y tasas

- Montos como enteros en unidades menores (centavos); nunca `float`.
- Monedas: USD, EUR, COP, ARS, MXN y BRL.
- Tasas de [open.er-api.com](https://open.er-api.com), guardadas como decimal con 8
  cifras. Se refrescan al consultarlas cuando superan 24 horas; con más de 48 horas
  se marcan como desactualizadas. Si no hay tasa, la operación responde `503`.
- Redondeo al más cercano, medio hacia par.
- Cada aporte en otra moneda guarda su equivalente en USD, la tasa y su fecha.

## Libro mayor y saldos

- Las líneas del libro no se modifican: anular un aporte crea una contraentrada con
  motivo, y solo puede hacerlo quien aportó.
- **Saldo contable**: resultado del libro en USD.
- **Saldo disponible**: contable menos retiros pendientes o aprobados.
- **Saldo de referencia**: estimación en otra moneda; no compromete la tasa.
- No se puede anular un aporte si el saldo disponible no lo cubre.

## Retiros

```
pending ──► approved ──► disbursed
   ├──────► rejected
   └──────► cancelled
```

- La solicitud reserva el saldo; no puede superar el disponible.
- Mientras está pendiente, el monto en la moneda de entrega es estimado; la tasa se
  fija al aprobar.
- Solo quien solicitó puede cancelar. Rechazar exige un motivo de 3 a 280
  caracteres.
- Nadie aprueba ni desembolsa su propia solicitud.
- El saldo contable baja solo al desembolsar, que es **simulado**.

## Idempotencia y visibilidad

- Aportes, retiros y desembolsos usan `Idempotency-Key`: repetir la misma
  operación no la duplica; reutilizar la clave en otra responde `409`.
- Cada integrante ve sus aportes y solicitudes. Quien tiene permiso de consulta
  ve los aportes del resto; quien puede aprobar ve todas las solicitudes.
- Un aporte o una solicitud que no se puede ver responde `404`.
