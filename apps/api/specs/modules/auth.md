# Módulo `auth` — spec as-built

**Estado**: `implemented` · **Fecha**: 2026-11-28 · **Feature de origen**:
[`002-auth`](../002-auth/spec.md)

## Responsabilidad

Registro abierto, sesiones y control de acceso por rol.

## Superficie HTTP

Ver [`contracts/openapi.yaml`](../002-auth/contracts/openapi.yaml):
`/registrations`, `/sessions` y `/sessions/current`. El registro y la representación
del usuario se rigen por [`009`](../009-documento-identidad-registro/contracts/openapi.yaml).

## Reglas vigentes

- Toda ruta exige sesión salvo las marcadas con `@Public()` (registro, login, salud).
- `@Roles('admin')` protege `/users`. El usuario se relee en cada petición.
- Contraseñas con `scrypt` y sal; tokens opacos guardados como SHA-256.
- Registro y login: 10 peticiones por minuto y origen.
- El registro exige país, tipo y número de documento; el administrador inicial se crea sin él.

## Deuda y riesgos conocidos

- Sin `DATABASE_URL`, cuentas y sesiones viven en memoria.
- Alta de cuenta y credencial sin transacción común: se compensa borrando la cuenta (`009`, D6).
- Sin recuperación de contraseña, verificación de correo o bloqueo por cuenta. El
  cambio de la contraseña propia llegó con [`011`](../011-perfil-propio/spec.md).
- Sin `trust proxy`: tras un balanceador el límite se compartiría.
- Los rechazos `401`, `403` y `429` de los guards no pasan por el interceptor de logs.
- Swagger sigue público.
