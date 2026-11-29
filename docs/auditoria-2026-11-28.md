# Auditoría técnica y evaluación de riesgos

> **Documento histórico.** Describe el estado del 2026-11-28; varios hallazgos ya
> cambiaron. Estado actual: [`architecture.md`](architecture.md).

**Fecha**: 2026-11-28 · **Alcance**: todo el monorepo (estado del directorio de
trabajo; no hay commits) · **Tipo**: solo lectura sobre el código (constitución §VI)

## 1. Veredicto

**38/100 — bloqueado para producción.** La API es un scaffold ordenado y apto como
base de desarrollo, pero no tiene autenticación, no persiste datos, falla ante
entradas simples y el proyecto no tiene ningún commit. El frontend descrito en la
documentación no está en disco.

El puntaje sirve para priorizar, no es una medición exacta. Como base de hackathon
en local la situación es manejable si se corrigen los riesgos R-02 a R-06.

| Área | Estado |
|---|---|
| Arquitectura de la API (capas, puerto de repositorio, DTOs) | Buena |
| Seguridad | Deficiente: sin autenticación ni autorización |
| Robustez de entradas | Deficiente: errores 500 y datos corruptos reproducidos |
| Pruebas | Parcial: 1 E2E en rojo |
| Frontend | Sin código fuente |
| Datos | Solo en memoria |
| Operación (git, CI, despliegue, logs) | Deficiente |
| Documentación | Abundante, pero no coincide con el repo en varios puntos |

### Actualización posterior (2026-11-28)

El resto del informe describe el estado **anterior** a estas correcciones; el puntaje
no se recalculó.

| ID | Estado |
|---|---|
| R-01 | Corregido en la API con `002-auth`: sesiones y `/users` solo para `admin` |
| R-03 | Web recreada con Nuxt 4: compila y los flujos de cuenta se probaron en navegador. Sin pruebas automatizadas; 8 avisos moderados en `npm audit` |
| R-04 | Corregido: `null` responde 422. `role` requirió además cambiar `@IsOptional()` |
| R-15 | Corregido: nombre en blanco responde 422 |
| R-16 | Corregido: responde 413. Falta declararlo en el contrato OpenAPI |
| R-06 | Parcial: `test:all` en verde (17 unitarias, 29 E2E); sin casos de error de `PUT` ni de 429 |

## 2. Verificaciones ejecutadas (Node 26.13.1)

| Comprobación | Resultado |
|---|---|
| `typecheck`, `lint`, `build` | Pasan |
| Unitarias | 8/8 pasan |
| E2E | **11/12; falla la paginación** (espera `total: 2`, obtiene 4) |
| Cobertura unitaria global | 35 % de líneas |
| Cobertura `users.service.ts` | 93 % líneas, 77 % ramas |
| Prettier (`--check`) | 8 archivos sin formatear |
| `npm audit` | 1 alta (`zod`), 3 moderadas (herramientas de desarrollo) |
| Búsqueda de secretos por patrones | Sin hallazgos (no sustituye a un escáner dedicado) |
| Sondas HTTP locales con `NODE_ENV=production` | Ver riesgos |

## 3. Matriz de riesgos

Probabilidad (P) e impacto (I) de 1 a 5; nivel = P × I.
Crítico ≥ 16 · Alto 10–15 · Medio 5–9 · Bajo ≤ 4.
La valoración asume que la API se expone en red.

| ID | Riesgo | P | I | Nivel | Evidencia |
|---|---|---|---|---|---|
| R-01 | Sin autenticación ni autorización | 5 | 5 | 25 Crítico | Reproducido |
| R-02 | Sin commits ni copia remota | 4 | 5 | 20 Crítico | Verificado |
| R-03 | Frontend sin código fuente | 5 | 4 | 20 Crítico | Verificado |
| R-04 | `PATCH` con `null` rompe o corrompe datos | 4 | 4 | 16 Crítico | Reproducido |
| R-05 | Reglas financieras sin definir | 4 | 4 | 16 Crítico | Verificado (documental) |
| R-06 | Suite en rojo con la feature marcada como terminada | 5 | 3 | 15 Alto | Reproducido |
| R-07 | Persistencia en memoria | 5 | 3 | 15 Alto | Código (por diseño) |
| R-08 | Sin CI ni gate automático | 4 | 3 | 12 Alto | Verificado |
| R-09 | CORS abierto por defecto, incluso en producción | 3 | 4 | 12 Alto | Reproducido |
| R-10 | Rate limit compartido tras proxy y aplicado a las sondas | 4 | 3 | 12 Alto | Reproducido en parte |
| R-11 | PII en logs | 4 | 3 | 12 Alto | Reproducido |
| R-12 | Rechazos sin registrar (429, 404 de ruta) | 4 | 3 | 12 Alto | Reproducido |
| R-13 | Unicidad de email sin garantía al migrar a BD | 3 | 4 | 12 Alto | Análisis de código |
| R-14 | Documentación y contrato desalineados | 4 | 2 | 8 Medio | Verificado |
| R-15 | Nombre vacío aceptado | 3 | 2 | 6 Medio | Reproducido |
| R-16 | Cuerpo demasiado grande devuelve 500 | 3 | 2 | 6 Medio | Reproducido |
| R-17 | Swagger público en producción | 3 | 2 | 6 Medio | Reproducido |
| R-18 | `X-Request-Id` sin límite ni formato | 2 | 3 | 6 Medio | Reproducido |
| R-19 | Dependencia `zod` con aviso alto | 1 | 3 | 3 Bajo | `npm audit` |

## 4. Detalle y remediación

### Críticos

**R-01 · Sin autenticación ni autorización.** Cualquiera puede listar, crear,
modificar y borrar usuarios, incluso crear un `admin`
([users.controller.ts](../apps/api/src/modules/users/users.controller.ts)).
Está declarado fuera de alcance en la spec, pero R10 de la revisión de arquitectura
lo considera no diferible en una solución financiera.
→ Abrir la feature `Auth` antes de cualquier módulo de dinero y antes de exponer la
API; restringir quién puede asignar `role`.

**R-02 · Sin commits ni remoto.** `master` no tiene ningún commit, todo está sin
seguimiento y no hay remoto configurado. Un borrado accidental no se puede
recuperar con git.
→ Revisar `.gitignore`, hacer el commit inicial y subir a un remoto privado.

**R-03 · Frontend sin código fuente.** `apps/web` solo contiene `.nuxt/`, `.data/`,
`node_modules/` vacío y `server/` vacío. No hay `package.json`, `.vue`,
`nuxt.config` ni `specs/`. Se deduce que `dev:web` e `install:all` no pueden
completar la parte web (no se ejecutaron). `.nuxt/nuxt.d.ts` apunta a un
`node_modules` en la raíz, que existe y las reglas del repo prohíben. No se pudo
determinar si el código se perdió o nunca se creó.
→ Buscar los fuentes en otra copia o equipo antes de limpiar nada; si no existen,
regenerar el esqueleto y corregir la documentación.

**R-04 · `PATCH` con `null`.** `PartialType` omite la validación cuando el valor es
`null`, y el servicio solo descarta `undefined`.

| Petición | Resultado |
|---|---|
| `{"name": null}` | 500 (`null.trim()`) |
| `{"email": null}` | 500 |
| `{"role": null}` | **200 y el usuario queda con `role: null`** |

→ En [update-user.dto.ts](../apps/api/src/modules/users/dto/update-user.dto.ts) usar
`PartialType(CreateUserDto, { skipNullProperties: false })` (la opción existe en la
versión instalada de `@nestjs/swagger`) y añadir las tres pruebas.

**R-05 · Reglas de negocio sin escribir.**
[business-rules.md](business-rules.md) está pendiente: moneda base, redondeo,
idempotencia, máquina de estados de retiro y permisos. El producto previsto mueve
dinero.
→ Resolver R3–R5 y R8 de [architecture-review.md](architecture-review.md) antes de
`002-families` y `003-funds-ledger`. Son decisiones de negocio que requieren a una
persona.

### Altos

**R-06 · E2E en rojo.** Los casos comparten el repositorio en memoria. La deuda está
documentada en la spec as-built, pero `tasks.md` marca T015 como completada ("en
verde") y la spec figura `implemented`, contra la constitución §V. Además `PUT` no
tiene caso E2E de error y el 429 no se prueba.
→ Crear la app en `beforeEach` (o limpiar el repositorio) y completar los casos.

**R-07 · Persistencia en memoria.** Cada reinicio borra todo y varias instancias no
compartirían datos. Listado y búsqueda por email recorren la colección completa.
→ Adaptador Prisma/PostgreSQL con paginación en base de datos.

**R-08 · Sin CI.** No hay workflows, así que R-06 puede pasar inadvertido.
→ Pipeline con `npm ci` y `npm run test:all` en cada cambio.

**R-09 · CORS.** El valor por defecto es `*`, que
[setup.ts](../apps/api/src/common/setup.ts) convierte en reflejar cualquier origen.
Una sonda desde `https://evil.example` fue aceptada. Contradice §IV y R7. El
`.env.example` además lista los puertos 4200 y 3001, mientras la documentación sitúa
la web en el 3000, el mismo de la API.
→ Fallar al arrancar si `NODE_ENV=production` y `CORS_ORIGINS` es `*` o falta;
fijar un puerto distinto para la web.

**R-10 · Rate limit.** No se configura `trust proxy`, así que tras un balanceador
los clientes compartirían cupo (análisis; en local, rotar `X-Forwarded-For` no
cambió el cupo). `/health/live` respondió 429 tras 100 peticiones, lo que puede
hacer que un orquestador reinicie el servicio.
→ Configurar `trust proxy` según la plataforma y excluir las sondas con
`@SkipThrottle()`.

**R-11 · PII en logs.** El interceptor registra `originalUrl`, incluido
`?search=correo@dominio`; el filtro de errores registra la misma URL. Los logs no
son estructurados y `LOG_LEVEL` se valida pero no se usa. Contradice §IV.
→ Registrar la ruta sin query, usar logs estructurados y aplicar `LOG_LEVEL`.

**R-12 · Puntos ciegos.** El interceptor se ejecuta después de los guards y solo en
rutas existentes: los 429 y los 404 de ruta no dejan rastro, justo las señales de
abuso.
→ Mover el registro de acceso a un middleware.

**R-13 · Unicidad de email.** Se comprueba y luego se inserta, en dos pasos. Con 20
peticiones simultáneas en memoria no hubo duplicados, pero con una BD real habrá
una ventana de carrera.
→ Índice `UNIQUE` y traducir su violación a 409.

### Medios y bajos

- **R-14 · Documentación y contrato**:
  - La documentación enlaza `apps/web/README.md` y `apps/web/specs/`, y describe
    `infrastructure/docker`; ninguno existe.
  - `docs/api.md` está pendiente y dice que el scaffold sigue en la raíz.
  - El README de la API muestra `.claude/` y `.specify/` dentro de `apps/api`.
  - Los decoradores del controlador no declaran 400, 422 ni 429, por lo que Swagger
    no puede coincidir con el contrato (§III).
  - `ParseUUIDPipe` no restringe a UUID v4, como pide §III.
- **R-15**: `name: "     "` pasa `MinLength(2)` y se guarda como `""`. Recortar en el
  DTO, antes de validar.
- **R-16**: superar `BODY_LIMIT` responde 500 en vez de 413 y ensucia los logs de
  error. El filtro debe respetar el estado de los errores del parser.
- **R-17**: `/api/docs-json` responde 200 en producción. Deshabilitar o proteger.
- **R-18**: se aceptó y registró un identificador de 4008 caracteres; el contrato lo
  define como UUID. Validar formato o longitud.
- **R-19**: el aviso de `zod` afecta a la validación de colecciones grandes; aquí
  solo valida variables de entorno, así que la exposición es mínima. Actualizar a la
  versión 4 implica un cambio mayor.

## 5. Fortalezas

- Separación controlador → servicio → repositorio con inyección por token.
- Validación estricta (`whitelist`, `forbidNonWhitelisted`) y errores 500 sin trazas
  hacia el cliente.
- Configuración validada con Zod, `helmet`, límite de body y rate limiting activos.
- Dockerfile multietapa que ejecuta como usuario no root.
- `.env` ignorado por git y buenos guardrails de dominio ya escritos.

## 6. Plan de acción

| Orden | Acción | Riesgos | Esfuerzo estimado |
|---|---|---|---|
| 1 | Commit inicial y remoto | R-02 | Minutos |
| 2 | Recuperar o recrear `apps/web` | R-03 | Horas |
| 3 | Corregir `null`, nombre vacío y 413, con pruebas | R-04, R-15, R-16 | Horas |
| 4 | Aislar E2E y añadir CI | R-06, R-08 | Horas |
| 5 | Endurecer CORS, throttling, logs y Swagger | R-09–R-12, R-17, R-18 | 1 día |
| 6 | Escribir reglas de negocio | R-05 | 1 día |
| 7 | Autenticación y autorización | R-01 | Varios días |
| 8 | PostgreSQL con restricciones | R-07, R-13 | Varios días |
| 9 | Alinear documentación y contrato, actualizar `zod` | R-14, R-19 | Horas |

Los esfuerzos son estimaciones gruesas. Las correcciones que cambian comportamiento
deben seguir el flujo SDD o la excepción de fix trivial (constitución §I).

## 7. Fuera de lo revisado

- Imagen Docker: se leyó el `Dockerfile`, pero no se construyó ni escaneó.
- Pruebas de carga y de penetración.
- Despliegue, backups y monitoreo: no hay ambientes configurados.
- Frontend: no hay código que auditar.
- Swagger generado frente al contrato: no se comparó campo a campo.

**Efectos de la auditoría**: se creó este documento; `npm run build` regeneró
`apps/api/dist/` (ignorado por git); `npm audit` y `npm outdated` consultaron el
registro de npm.
