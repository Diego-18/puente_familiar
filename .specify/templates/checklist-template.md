# Checklist de calidad: [Título]

**Feature**: `NNN-slug` · **Fecha**: `YYYY-MM-DD`

## Especificación

- [ ] No se mencionan tecnologías concretas en la spec (solo comportamiento).
- [ ] Todos los criterios de aceptación son medibles.
- [ ] Se documentan los casos de error y los estados límite.
- [ ] No quedan preguntas ambiguas sin respuesta asumida.

## Plan

- [ ] Constitution check completo sin violaciones sin justificar.
- [ ] El contrato HTTP precede al código.
- [ ] Cada fase tiene un artefacto verificable.

## Implementación

- [ ] Cada FR tiene al menos un test que lo cubre.
- [ ] Cada endpoint del contrato tiene prueba E2E (éxito + error).
- [ ] DTOs de request con validación estricta y DTOs de respuesta explícitos.
- [ ] Códigos de estado y `Location` conformes al contrato.
- [ ] `npm run test:all` pasa.
- [ ] Documentación actualizada.
