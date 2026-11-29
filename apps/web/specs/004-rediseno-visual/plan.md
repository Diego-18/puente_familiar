# Plan de implementación: Rediseño visual

**ID de feature**: `004-rediseno-visual` · **Spec**: [`spec.md`](spec.md) · **Fecha**: `2026-11-29`

## Constitution check

| Principio | Estado | Justificación |
| --- | --- | --- |
| I. SDD | ✅ | Spec antes del código. |
| III. Contratos | ✅ | Sin cambios. |
| IV. Seguridad | ⚠️ | La tipografía se pide a Google Fonts (petición a un tercero, sin datos del fondo). |
| V. Calidad | ⚠️ | La apariencia se comprueba en navegador; la lógica nueva (`moneyParts`, `initials`) con pruebas. |

## Decisiones

- **D1. Lenguaje visual**: fondo casi blanco, titulares apretados, botones píldora, tarjetas de radio grande, panel de saldo en degradado violeta con acento menta. Marca propia (dos círculos), sin activos de terceros.
- **D2. Tipografía** Plus Jakarta Sans con alternativa del sistema. Alternativa rechazada: añadir un paquete de fuentes como dependencia.
- **D3. Formularios en `<dialog>` nativo** (`BottomSheet`): foco atrapado y Escape sin librerías.
- **D4. Iconos** propios en SVG (`AppIcon`): son pocos.
- **D5. Barra inferior flotante** para inicio y avisos.

## Complexity tracking

| Violación | Por qué | Alternativa rechazada |
| --- | --- | --- |
| §IV tipografía externa | Mejora visible sin dependencia nueva. | Fuente del sistema: se ve genérica. |

## Verificación

`npm run typecheck`, `npm test`, `npm run build` y recorrido en navegador.
