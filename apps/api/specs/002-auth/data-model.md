# Modelo de datos

| Entidad | Campos | Reglas |
| --- | --- | --- |
| `Credential` | `userId`, `passwordHash` | Una por usuario. Formato `salt:hash` en base64url |
| `Session` | `tokenHash`, `userId`, `expiresAt` | Clave `tokenHash`; las expiradas se descartan |

`User` no cambia: la contraseña vive aparte para que nunca viaje en sus respuestas.
