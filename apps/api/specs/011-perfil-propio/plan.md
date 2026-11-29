# Plan de implementación: Perfil propio

**ID de feature**: `011-perfil-propio` · **Spec**: [`spec.md`](spec.md) · **Fecha**: `2026-11-29`

## Constitution check

| Principio | Estado | Justificación |
| --- | --- | --- |
| I. SDD | ✅ | Spec, contrato, plan y tareas antes del código. |
| II/III | ✅ | Subrecursos en sustantivo, como `/users/{userId}/document`; DTOs estrictos. |
| IV. Seguridad | ✅ | Solo la persona titular; límite de intentos; sesiones revocadas. |
| V. Calidad | ✅ | Unitarias y E2E. |

## Decisiones

- **D1.** `AccountService` y `AccountController` en `auth`, que ya tiene credenciales y sesiones. Alternativa rechazada: abrir `PATCH /users/{id}` a no administradores, que expondría correo y rol.
- **D2.** `422` y no `401` ante contraseña actual errónea: un `401` cerraría la sesión en el cliente.
- **D3.** `SessionRepository.removeOthers(userId, keepTokenHash)` en los dos adaptadores.

## Modelo de datos

Sin cambios de esquema.

## Impacto

`auth` (módulo, DTOs, repositorio de sesiones). `users` sin cambios.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Adivinar la contraseña con una sesión robada | Límite de intentos (NFR-002). |
| El adaptador Prisma no se prueba en memoria | Consulta mínima; revisada por tipos. |

## Verificación

`npm run test:all`.
