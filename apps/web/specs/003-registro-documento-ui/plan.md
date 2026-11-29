# Plan de implementación: Documento de identidad en el registro (web)

**ID de feature**: `003-registro-documento-ui` · **Spec**: [`spec.md`](spec.md) · **Fecha**: `2026-11-28`

## Contexto técnico

- Nuxt 4 + Vue 3 + Pinia. Archivos existentes: `app/pages/registro.vue`, `app/services/auth.ts`, `app/stores/auth.ts`, `app/composables/useSubmit.ts`, `app/components/FormErrors.vue`.
- Contratos: `009` (`POST /registrations`, `PUT /users/{userId}/document`).
- Dependencia: `009` implementada en la API antes de desplegar esta feature (R4 de `002`).

## Constitution check

| Principio | Estado | Justificación |
| --- | --- | --- |
| I. SDD | ✅ | Spec validada; el plan precede a las tareas. |
| II. REST | ✅ | Sin rutas nuevas. |
| III. Contratos | ✅ | Consume el contrato de `009`; no crea uno. |
| IV. Seguridad | ✅ | Documento fuera de URL y de `localStorage` (FR-007); mensaje genérico (FR-004). |
| V. Calidad | ⚠️ | Sin runner de pruebas hasta que `002/T002` se complete. Ver *Complexity tracking*. |

## Investigación / decisiones

- **D1. Catálogo de tipos en la interfaz**: copia del catálogo de `009` en `app/composables/useDocumentCatalog.ts`, con una prueba que compara sus valores con los de `apps/api/src/common/documents/document-catalog.ts`. Alternativa rechazada: pedir el catálogo a la API en cada registro, lo que añade una petición antes de poder usar el formulario.
- **D2. Normalización en la interfaz y en la API**: la interfaz normaliza antes de enviar (FR-003), y la API vuelve a normalizar con las mismas reglas.
- **D3. Aviso para cuentas sin documento**: el inicio comprueba `document: null` en el perfil y muestra un banner (FR-005). No bloquea la navegación.

## Componentes y páginas

- `app/pages/registro.vue`: se añaden país, tipo (filtrado) y número.
- `app/composables/useDocumentCatalog.ts`: tipos por país (D1).
- `app/composables/useSubmit.ts`: se reutiliza sin cambios.
- `app/components/DocumentRegisterBanner.vue`: aviso para cuentas sin documento (FR-005).
- `app/pages/perfil/documento.vue`: formulario que llama a `PUT /users/{userId}/document`.
- `app/services/auth.ts`: `register` envía los campos nuevos; se añade `setDocument`.

## Contratos

- Ninguno nuevo. Consume `009`.

## Impacto en módulos existentes

- `001-auth-ui`: cambia el formulario de registro. Sus pruebas deben actualizarse para enviar el documento.
- `002-fondos-ui`: el aviso de cuentas sin documento complementa la invitación (`002`, FR-009).

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
| --- | --- | --- | --- |
| R1. Catálogo de la interfaz desalineado con la API | Media | Medio | Prueba de igualdad de catálogos (D1). |
| R2. Registro roto si se despliega antes que `009` | Alta | Alto | Orden de despliegue en `docs/roadmap-sdd.md`. |

## Estructura de archivos

```
apps/web/app/
├── pages/registro.vue
├── pages/perfil/documento.vue
├── components/DocumentRegisterBanner.vue
├── composables/useDocumentCatalog.ts
├── composables/__tests__/useDocumentCatalog.spec.ts
└── services/auth.ts
```

## Fases de implementación

1. Catálogo y prueba de igualdad con la API (D1).
2. Formulario de registro y servicio.
3. Aviso y página de perfil.
4. Verificación.

## Complexity tracking

| Violación | Por qué se necesita | Alternativa rechazada | Validada por |
| --- | --- | --- | --- |
| §V. Calidad: sin runner de pruebas hasta que `002/T002` se complete | La prueba de igualdad de catálogos necesita Vitest. | Comparación a mano: no cumple §V. | Agente. Depende de `002/T002`. |

## Verificación

- `npm run typecheck` y `npm run build` en verde.
- Prueba de igualdad de catálogos en verde.
- Registro con documento válido, duplicado y tipo fuera del país.
- Cuenta existente sin documento: aviso y registro desde el perfil.
