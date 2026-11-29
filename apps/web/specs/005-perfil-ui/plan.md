# Plan de implementación: Mi perfil

**ID de feature**: `005-perfil-ui` · **Spec**: [`spec.md`](spec.md) · **Fecha**: `2026-11-29`

## Constitution check

| Principio | Estado | Justificación |
| --- | --- | --- |
| I. SDD | ✅ | Consume `011`, especificada primero. |
| IV. Seguridad | ✅ | Dos rutas más en la lista cerrada del reenvío. |
| V. Calidad | ⚠️ | Sin pruebas de componentes (como `002`): prueba del reenvío y recorrido en navegador. |

## Diseño

- `pages/perfil/index.vue`: cabecera, nombre, contraseña y documento.
- `services/auth.ts`: `updateProfile` y `changePassword`.
- `app.vue`: tercera pestaña. Sin stores nuevos: `auth.reload()` refresca la cuenta.

## Complexity tracking

| Violación | Por qué | Alternativa rechazada |
| --- | --- | --- |
| §V sin pruebas de componentes | Igual que `002`. | Añadir una dependencia no pedida. |

## Verificación

`npm run typecheck`, `npm test`, `npm run build` y navegador a 360 px.
