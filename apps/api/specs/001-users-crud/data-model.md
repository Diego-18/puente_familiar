# Modelo de datos — User

| Campo | Tipo | Obligatorio | Regla | Ejemplo |
| --- | --- | --- | --- | --- |
| `id` | string (UUID v4) | sí | Generado por el sistema, inmutable | `9f1c7f3e-...` |
| `email` | string | sí | Único (case-insensitive), normalizado a minúsculas, máx. 254 | `ana@example.com` |
| `name` | string | sí | 2–100 caracteres, trim | `Ana López` |
| `role` | enum | no | `admin` \| `member`; defecto `member` | `member` |
| `createdAt` | string (ISO-8601) | sí | UTC, inmutable | `2026-11-28T10:00:00.000Z` |
| `updatedAt` | string (ISO-8601) | sí | UTC, se actualiza en PUT/PATCH | `2026-11-28T10:05:00.000Z` |

## Invariantes

1. No pueden existir dos usuarios con el mismo `email` normalizado.
2. `createdAt <= updatedAt`.
3. `role` siempre es uno de los dos valores del enum.
4. Ningún campo sensible se expone (no hay contraseña en esta feature).

## Representación interna

```ts
interface User {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'member';
  createdAt: string;
  updatedAt: string;
}
```

## Consultas soportadas

- `search`: coincidencia parcial, case-insensitive, sobre `name` o `email`.
- `role`: igualdad exacta.
- Orden por `createdAt` descendente (determinista para la paginación).
