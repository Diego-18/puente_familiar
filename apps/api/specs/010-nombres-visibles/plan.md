# Plan de implementación: Nombres visibles

**ID de feature**: `010-nombres-visibles` · **Spec**: [`spec.md`](spec.md) · **Fecha**: `2026-11-29`

## Contexto técnico

Módulo `funds`. `FundsService.toView` ya carga la cuenta de cada integrante.

## Constitution check

| Principio      | Estado | Justificación                                                    |
| -------------- | ------ | ---------------------------------------------------------------- |
| I. SDD         | ✅     | Spec, contrato, plan y tareas antes del código.                  |
| III. Contratos | ✅     | Contrato primero; DTOs explícitos.                               |
| IV. Seguridad  | ✅     | Solo nombre y nombre del fondo, a quien ya podía ver el recurso. |
| V. Calidad     | ✅     | Unitarias y E2E.                                                 |

## Decisiones

- **D1.** El servicio compone `MemberView` (con `name`) e `InvitationView` (con `fundName`). Alternativa rechazada: componer en el controlador, que no debe tocar el almacenamiento (§V).
- **D2.** Una consulta del fondo por invitación listada (máximo 100), igual que la lista de integrantes. Alternativa rechazada: un método nuevo de repositorio en dos adaptadores sin una necesidad medida.

## Modelo de datos

Sin cambios.

## Impacto

`funds.service.ts`, `dto/index.ts` y sus pruebas. `docs/api.md` si describe estas respuestas.

## Riesgos

- Un integrante ve el nombre de otro: es el objetivo (`004`, FR-007 ya permite ver la lista).

## Verificación

`npm run test:all` en `apps/api`.
