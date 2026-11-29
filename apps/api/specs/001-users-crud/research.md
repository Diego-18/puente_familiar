# Investigación y decisiones técnicas — 001-users-crud

## 1. Persistencia

- **Alternativas**: (a) TypeORM + SQLite, (b) Prisma + SQLite, (c) repositorio en
  memoria detrás de un puerto.
- **Decisión**: (c). El objetivo es una estructura base ejecutable en cualquier
  entorno sin build tools nativas. El puerto `USER_REPOSITORY` es una interfaz;
  cambiar a (a) o (b) solo requiere un nuevo proveedor en `users.module.ts`.
- **Consecuencia**: los datos se pierden al reiniciar. Documentado en README.

## 2. Códigos de estado de validación

- **Alternativas**: 400 (RFC 9110 genérico) vs 422 (RFC 9110 §15.5.21, semánticamente
  incorrecto pero sintácticamente bien formado).
- **Decisión**: 422 para errores de validación de `class-validator`, 400 para JSON
  malformado. El contrato y el filtro global lo reflejan.

## 3. Formato de error

- **Alternativas**: `{ message, error, statusCode }` (Nest por defecto) vs RFC 7807.
- **Decisión**: RFC 7807 (`application/problem+json`) por ser estándar y
  extensible (`requestId`, `errors[]`).

## 4. Envelope de respuesta

- **Alternativas**: envolver todo en `{ data }` vs documento raíz para recursos y
  `{ data, meta }` solo para colecciones.
- **Decisión**: la segunda. Evita obligar al cliente a desempaquetar cada recurso
  y mantiene la representación REST canónica.

## 5. Estrategia de ID

- **Alternativa elegida**: `randomUUID()` de `node:crypto` (UUID v4). Sin
  dependencias y disponible en Node ≥ 14.17.

## 6. Versionado

- **Decisión**: prefijo de URI `api/v1` configurable por `API_PREFIX`. El health
  check queda fuera del prefijo para sondas de infraestructura.
