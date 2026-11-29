# Plan: Pantallas de registro e inicio de sesión

**ID**: `001-auth-ui` · **Spec**: [`spec.md`](./spec.md) · **Fecha**: `2026-11-28`

## Contexto técnico

Nuxt 4 + Vue 3 + Pinia + TypeScript.

## Decisiones

| Decisión | Motivo y alternativa rechazada |
| --- | --- |
| Nuxt 4 en lugar de Nuxt 3 | Nuxt 3 terminó su soporte el 2026-07-31 (notas de la versión 3.21.0) |
| Rutas de servidor que replican `/registrations` y `/sessions` | Guardan el token en cookie `httpOnly`, `SameSite=Strict`. Rechazado: `localStorage`, expuesto a XSS |
| Solo `application/json` en los envíos | Impide formularios enviados desde otros sitios |
| Puerto 3001 | El 3000 es de la API |
| `overrides.vite = 8.3.8` | Con Vite 8.4.0 falla la compilación SSR (`unctx` resuelto como externo e interno). Retirar al actualizar Nuxt y comprobar `npm run build` |

## Estado (Pinia)

`auth`: `user`, `loaded`; acciones `load`, `login`, `register`, `logout`.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| La API ve una sola IP (la del servidor web): el límite de 10 intentos se comparte entre usuarios | Pendiente: reenviar la IP y configurar `trust proxy` en la API |
| La expiración se detecta al recargar | Aceptado en esta iteración |

## Verificación

`npm run typecheck` y `npm run build`. No hay suite de pruebas en este workspace.
