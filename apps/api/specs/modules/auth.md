# Módulo `auth` — spec as-built

**Estado**: `implemented` · **Fecha**: 2026-11-28 · **Feature de origen**:
[`002-auth`](../002-auth/spec.md)

## Responsabilidad

Registro abierto, sesiones y control de acceso por rol.

## Superficie HTTP

Ver [`contracts/openapi.yaml`](../002-auth/contracts/openapi.yaml):
`/registrations`, `/sessions` y `/sessions/current`.

## Reglas vigentes

- Toda ruta exige sesión salvo las marcadas con `@Public()` (registro, login, salud).
- `@Roles('admin')` protege `/users`. El usuario se relee en cada petición.
- Contraseñas con `scrypt` y sal; tokens opacos guardados como SHA-256.
- Registro y login: 10 peticiones por minuto y origen.

## Deuda y riesgos conocidos

- Cuentas y sesiones en memoria.
- Sin recuperación ni cambio de contraseña, verificación de correo o bloqueo por cuenta.
- Sin `trust proxy`: tras un balanceador el límite se compartiría.
- Los rechazos `401`, `403` y `429` de los guards no pasan por el interceptor de logs.
- Swagger sigue público.
