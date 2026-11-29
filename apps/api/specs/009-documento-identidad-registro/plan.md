# Plan de implementación: Documento de identidad en el registro

**ID de feature**: `009-documento-identidad-registro` · **Spec**: [`spec.md`](spec.md) · **Fecha**: `2026-11-28`

## Contexto técnico

- NestJS 11 + Express 5, Prisma 7 (PostgreSQL / Neon) con puertos de repositorio; adaptador en memoria sin `DATABASE_URL`.
- Módulos afectados: `auth` (`registrations.controller.ts`, `auth.service.ts`, `prisma-credentials.repository.ts`), `users` (`prisma-users.repository.ts`, `users.repository.ts`, DTOs de respuesta), `common` (utilidades y catálogo).
- Sin dependencias nuevas.

## Constitution check

| Principio | Estado | Justificación |
| --- | --- | --- |
| I. SDD | ✅ | Spec validada; este plan precede a las tareas. |
| II. REST | ✅ | `POST /registrations` ya existe; el documento propio se modifica con `PUT /users/{userId}/document` (sustantivo plural + identificador). |
| III. Contratos | ✅ | `contracts/openapi.yaml` describe los cambios antes del código. |
| IV. Seguridad | ✅ | Enmascarado en respuestas, sin documento en URL ni logs, mensajes genéricos ante duplicado (FR-005). |
| V. Calidad | ✅ | Pruebas por FR; E2E por endpoint con caso de error; concurrencia. |

## Investigación / decisiones

- **D1. Catálogo de tipos por país** en `common/documents/document-catalog.ts`: CO (CC, CE, PASSPORT), AR (DNI, PASSPORT), MX (CURP, PASSPORT), BR (CPF, PASSPORT), VE (CI, PASSPORT). Alternativa rechazada: texto libre, que impide validar.
- **D2. Validación de formato** por tipo: CURP (18 caracteres alfanuméricos) y CPF (11 dígitos) por longitud y patrón; los demás tipos, por dígitos o alfanumérico y rango de longitud. Certeza ≥ 80 % en la estructura general. **Los rangos exactos de cada país se confirman con la fuente oficial antes de producción** (riesgo R4).
- **D3. Normalización** antes de validar y de guardar: mayúsculas, sin espacios, puntos ni guiones. Alternativa rechazada: guardar el valor tal como se escribió, que permitiría duplicados con formato distinto.
- **D4. Duplicado en registro y en documento propio**: `422` con mensaje genérico "no se pudo completar el registro", sin campo ni valor (decisión confirmada por el usuario). Tipo o formato inválido: `422` con `errors[]` que explica el motivo sin repetir el valor (confirmado, 2026-11-28).
- **D5. Unicidad en base de datos**: índice único sobre `(country, document_type, document_number)`; los nulos no chocan en PostgreSQL. La comprobación previa en la aplicación no basta por la concurrencia (NFR-002).
- **D6. Registro atómico**: el documento son columnas de la fila del usuario, así que se guarda en la misma inserción. Si falla la credencial, el alta se compensa borrando la cuenta (mecanismo de `003`, FR-010). No es una transacción que abarque ambos repositorios: si además fallara el borrado (base caída), quedaría una cuenta sin credencial.
- **D7. Corrección del documento** (FR-007): solo si el documento no está en uso. El chequeo se consulta a través del puerto `DocumentUsagePort`. Esta feature implementa el puerto con respuesta `false`; `004` aporta el adaptador real (tarea T033 de `004`).
- **D8. Cuentas existentes**: columnas nulas; no se migran datos.
- **D9. Alta por administrador** (`POST /users`) sin documento: decisión confirmada; la cuenta queda sin documento.
- **D10. Representación**: todas las respuestas de usuario añaden `document` (enmascarado o `null`), también para su titular; la web `003` lo usa para avisar a las cuentas sin documento.
- **D11. Límite de peticiones**: `PUT /users/{userId}/document` usa el mismo límite que el registro, porque también permite probar documentos.

## Modelo de datos

Tabla `users` (Prisma `User`), cuatro columnas nuevas:

| Campo | Tipo | Nulo | Restricción |
| --- | --- | --- | --- |
| `country` | `char(2)` | sí | ISO 3166-1 alfa-2 del catálogo |
| `document_type` | `varchar(8)` | sí | del catálogo del país |
| `document_number` | `varchar(32)` | sí | normalizado |
| `document_registered_at` | `timestamptz(3)` | sí | fecha de registro del documento (spec, Entidades) |

- `CHECK`: las cuatro columnas son todas nulas o todas informadas.
- Índice único: `(country, document_type, document_number)`.

## Contratos

- HTTP: [`contracts/openapi.yaml`](contracts/openapi.yaml), con dos cambios: `POST /registrations` (campos nuevos) y `PUT /users/{userId}/document` (nuevo).
- Eventos: ninguno.

## Impacto en módulos existentes

- `auth`: el contrato de registro cambia (campos nuevos obligatorios). Los clientes de `001-auth-ui` deben enviar el documento: se cubre en la spec web `003` (pendiente).
- `users`: `POST /users` no pide ni acepta documento (FR-011). El CRUD sigue siendo solo para administradores.
- `004`: consume `DocumentUsagePort` para resolver invitaciones.

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
| --- | --- | --- | --- |
| R1. Documento en logs o en mensajes de validación | Media | Alto | Mensajes fijos; prueba E2E de privacidad. |
| R2. Dos registros simultáneos con el mismo documento | Media | Medio | Índice único y prueba de concurrencia. |
| R3. Registro a medias si falla el documento | Baja | Medio | Transacción única. |
| R4. Formatos oficiales por país inexactos | Media | Medio | Confirmar con fuente oficial antes de producción. |
| R5. Cambio de contrato rompe la web actual | Alta | Medio | Coordinar con la spec web `003`. |

## Estructura de archivos

```
apps/api/
├── prisma/schema.prisma                         # columnas de documento en User
├── prisma/migrations/<ts>_user_document/        # columnas, CHECK e índice único
└── src/
    ├── common/documents/
    │   ├── document-catalog.ts                  # D1
    │   ├── document-format.ts                   # D2
    │   └── normalize-document.ts                # D3
    ├── common/utils/mask-document.ts            # enmascarado (últimos 4)
    └── modules/
        ├── auth/registrations.controller.ts     # campos nuevos
        ├── auth/auth.service.ts                 # alta transaccional
        ├── users/user-document.controller.ts    # PUT /users/:userId/document
        ├── users/document-usage.port.ts         # DocumentUsagePort (D7)
        ├── users/identity-document.ts           # normalizar, validar y rechazo genérico
        ├── users/user-document.service.ts       # reglas del documento propio (FR-007)
        ├── users/dto/document.dto.ts            # entrada y documento enmascarado
        └── users/__tests__/                     # pruebas
```

## Fases de implementación

1. **Contrato y datos**: contrato, esquema y migración.
2. **Núcleo**: catálogo, normalización, validación y servicio, con pruebas primero.
3. **HTTP**: DTOs, controlador de documento, E2E.
4. **Cierre**: privacidad, concurrencia, `npm run test:all`.

## Complexity tracking

| Violación | Por qué se necesita | Alternativa rechazada | Validada por |
| --- | --- | --- | --- |
| Ninguna | — | — | — |

## Resultado de la verificación (2026-11-28)

- `npm run test:all` en verde: 58 pruebas unitarias y 43 E2E, con tipos, lint y build.
- El adaptador `PrismaUserRepository` no tiene pruebas automatizadas (NFR-003: sin infraestructura externa) y no se ejecutó contra la base; solo se verificó la migración.
- SC-003 (una cuenta sin documento no puede ser invitada) se cumple en `004`, que es quien resuelve invitaciones.
- La web actual no envía los campos nuevos: su registro responde `422` hasta implementar la web `003` (R5).

## Verificación

- `npm run test:all` en `apps/api` en verde.
- Registro con documento válido, duplicado, formato inválido y tipo no válido para el país.
- Cuenta sin documento: inicia sesión, usa la aplicación, no puede ser invitada.
- Corrección bloqueada cuando `DocumentUsagePort` devuelve `true`.
- Ningún cuerpo de respuesta, error o log contiene el número completo.
