# Puente Familiar

> **El dinero cruza fronteras. La confianza de la familia también debería.**

Carlos trabaja fuera y envía dinero. María lo administra. Andrea lo necesita para
un gasto en otro país y otra moneda. Entre mensajes, capturas de pantalla y cuentas
de memoria, alguien siempre termina preguntando: *«¿cuánto queda y en qué se
usó?»*

**Puente Familiar** convierte ese desorden en un fondo compartido donde cada quien
sabe qué puede hacer y qué pasó con cada centavo.

👉 **[Probar la aplicación](https://puentefamiliar.netlify.app)** · la primera carga
puede tardar cerca de un minuto mientras despierta el servidor gratuito.

> Es una demo: **ningún movimiento de dinero es real**. Usa datos inventados.

## Qué puedes hacer

| | |
|---|---|
| 👨‍👩‍👧 **Crear un fondo familiar** | Invita por documento de identidad y reparte roles: quién aporta, quién administra y quién recibe |
| 💱 **Aportar en varias monedas** | USD, EUR, COP, ARS, MXN y BRL, con la tasa y su fecha guardadas en cada aporte |
| 📊 **Ver saldos claros** | Un saldo contable en USD y una referencia estimada en la moneda que prefieras |
| ✅ **Pedir y aprobar retiros** | La solicitud reserva el saldo, otra persona la aprueba y se registra el desembolso |
| 🧾 **Revisar el historial** | Movimientos del fondo y avisos dentro de la aplicación |

## Lo interesante por dentro

- **Libro mayor inmutable.** Los errores no se borran: se anulan con una
  contraentrada que explica el motivo.
- **Sin errores de redondeo.** El dinero se calcula con enteros y redondeo bancario,
  nunca con decimales de coma flotante.
- **Doble clic sin doble cobro.** Claves de idempotencia y transacciones por fondo,
  con pruebas de concurrencia.
- **Nadie se aprueba a sí mismo.** Permisos validados en el servidor.
- **Privacidad por defecto.** El documento se muestra enmascarado y el token de
  sesión no llega al código del navegador.
- **Especificar antes de programar.** Cada funcionalidad tiene su spec, contrato
  OpenAPI, plan y tareas en el repositorio ([ver ejemplos](apps/api/specs/INDEX.md)).

## Con qué está hecho

| | Tecnología | Local | Publicado |
|---|---|---|---|
| Web | Nuxt 4 · Vue 3 · Pinia | <http://localhost:3001> | <https://puentefamiliar.netlify.app> |
| API | NestJS 11 · Prisma 7 | <http://localhost:3000/api/v1> | <https://puente-familiar-api.onrender.com/health> |
| Datos | PostgreSQL (opcional en local) | memoria o PostgreSQL | Neon |

---

## Instalar y levantar en local

No necesitas Docker ni base de datos para probar la aplicación. Los comandos
están escritos para PowerShell y se ejecutan desde la raíz del repositorio.

### Paso 1 · Requisitos

- **Node.js** 22.22.3 o superior (22.x), 24.15 o superior (24.x), o 26 en adelante.
- **Git**.

```powershell
node --version
```

### Paso 2 · Descargar el código

```powershell
git clone https://github.com/Diego-18/puente_familiar.git
```

```powershell
cd puente_familiar
```

### Paso 3 · Instalar dependencias

```powershell
npm run install:all
```

Instala `apps/api` y `apps/web`, que son proyectos independientes. No ejecutes
`npm install` en la raíz.

### Paso 4 · Configurar la API

Elige un modo:

| Modo | Para qué sirve | Configuración |
|---|---|---|
| **A. En memoria** | Probar rápido; los datos se borran al reiniciar la API | Opcional |
| **B. Con PostgreSQL** | Conservar los datos y cargar la demo | `apps/api/.env` |

La configuración vive en el archivo `apps/api/.env`, que **no se sube a git**.
`apps/api/.env.example` muestra la estructura.

**Modo A.** Sin `.env` la API ya arranca. Si quieres un usuario administrador,
crea el archivo con:

```dotenv
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=elige-una-clave-de-8-o-mas
```

Si tu `.env` define `DATABASE_URL`, la API usa esa base y no la memoria.

**Modo B.** Añade además las conexiones a tu base:

```dotenv
DATABASE_URL=postgresql://USUARIO:CLAVE@localhost:5432/puente
DIRECT_URL=postgresql://USUARIO:CLAVE@localhost:5432/puente
```

Con un proveedor como Neon, `DATABASE_URL` es la conexión con pool y `DIRECT_URL`
la directa. En un PostgreSQL local ambas son iguales. Crea las tablas:

```powershell
npm --prefix apps/api run db:deploy
```

<details>
<summary>¿No tienes PostgreSQL? Opción con Docker</summary>

```powershell
docker run -d --name puente-db -p 5432:5432 -e POSTGRES_PASSWORD=elige-una-clave -e POSTGRES_DB=puente postgres:17
```

Usa `postgres` como usuario y la clave que hayas elegido. Para volver a
encenderla: `docker start puente-db`.

</details>

### Paso 5 · Arrancar

Abre **dos terminales** en la raíz.

Terminal 1, la API:

```powershell
npm run dev:api
```

Terminal 2, la web:

```powershell
npm run dev:web
```

### Paso 6 · Comprobar

| Abre | Debes ver |
|---|---|
| <http://localhost:3000/health> | `"status":"ok"` |
| <http://localhost:3000/api/docs> | La documentación interactiva (Swagger) |
| <http://localhost:3001> | La pantalla de inicio de sesión |

### Paso 7 · Recorrer la aplicación

1. En la web, regístrate. Se pide país, tipo y número de documento (usa datos
   inventados).
2. Crea un fondo: quedas a cargo de su administración.
3. En **Integrantes → Invitar a alguien**, invita a otra persona por su
   **documento** con los roles **Aporta** y **Recibe dinero**.
4. En una ventana privada, esa persona se registra con el mismo documento y acepta
   la invitación (caduca a los 30 días).
5. Con su cuenta, haz un **aporte** y después solicita un **retiro**.
6. Con tu cuenta, aprueba la solicitud y registra el desembolso. Nadie puede
   aprobar su propia solicitud.

El usuario administrador del paso 4 (configuración) gestiona usuarios por la API. No tiene documento, así
que para crear fondos debe registrarlo primero en su perfil.

### Datos de demostración (solo modo B)

Crea tres cuentas ficticias (`demo.maria@example.com`, `demo.carlos@example.com`
y `demo.andrea@example.com`), un fondo de María y las invitaciones de Carlos
(aportante) y Andrea (beneficiaria). La contraseña la eliges tú:

```powershell
$env:DEMO_PASSWORD = "elige-una-clave-de-8-o-mas"
```

```powershell
npm --prefix apps/api run db:seed:demo
```

Repetirlo no duplica datos. No se ejecuta con `NODE_ENV=production`.

---

## Si algo falla

| Síntoma | Causa y solución |
|---|---|
| `EADDRINUSE` | El puerto 3000 o 3001 está ocupado. Cierra el proceso anterior |
| `Configuración de entorno inválida` | Revisa la variable que indica el mensaje en `apps/api/.env` |
| `ADMIN_EMAIL y ADMIN_PASSWORD deben definirse juntas` | Define las dos o ninguna |
| La web dice que no puede contactar la API | Arranca la API (terminal 1) |
| No se conecta a la base | Comprueba que esté encendida y las dos URL |
| Aportes o conversiones responden `503` | No hay tasas de cambio; revisa tu conexión a internet |
| Error al importar `generated/prisma` | Ejecuta `npm --prefix apps/api run db:generate` |

Si la API usa otra dirección, indícasela a la web antes de arrancarla:

```powershell
$env:NUXT_API_BASE_URL = "http://localhost:3000/api/v1"
```

---

## Pruebas

```powershell
npm run test:all:api
```

```powershell
npm --prefix apps/web run test
```

```powershell
npm --prefix apps/web run typecheck
```

## Publicar en internet

Cada push a `master` despliega la web en Netlify y la API en Render. Pasos y
variables en [`docs/deployment.md`](docs/deployment.md).

## Estructura

```
puente-familiar/
├── apps/
│   ├── api/          # API NestJS (src, prisma, test, specs)
│   └── web/          # Web Nuxt (app, server, shared, specs)
├── packages/shared/  # reservado para contratos compartidos (aún vacío)
├── infrastructure/   # reservado para scripts de base de datos
├── docs/             # arquitectura, reglas de negocio y despliegue
├── render.yaml       # despliegue de la API
├── netlify.toml      # despliegue de la web
└── .specify/         # constitución y plantillas SDD
```

## Documentación

| Documento | Contenido |
|---|---|
| [API](apps/api/README.md) | Configuración, convenciones y pruebas de la API |
| [Web](apps/web/README.md) | Pantallas y estructura del frontend |
| [Endpoints](docs/api.md) | Rutas disponibles |
| [Reglas de negocio](docs/business-rules.md) | Roles, saldos, tasas y retiros |
| [Arquitectura](docs/architecture.md) | Foto técnica del sistema |
| [Estructura](docs/project-structure.md) | Organización de carpetas |
| [Despliegue](docs/deployment.md) | Netlify, Render y Neon |

El desarrollo sigue **Spec-Driven Development**: ver
[specs de la API](apps/api/specs/README.md) y
[specs de la web](apps/web/specs/README.md).
