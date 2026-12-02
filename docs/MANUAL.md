# Manual técnico · GESTIÓN DAYSA / TÉCNICA NAVAL

Manual para el programador que tenga que mantener, reparar o ampliar la app. Describe cómo está armada, dónde está cada cosa, cómo se publica y cómo se resuelven los problemas que ya aparecieron.

Versión del manual: 2 de diciembre de 2026 (código en `main`, commit `28c0142`).

> **Regla de oro:** este documento no tiene ninguna clave. Las claves están solo en Vercel (Environment Variables) y en Supabase. Nunca se suben al repositorio ni se pegan en chats.

---

## 1. Qué es la app

App web interna (instalable en PC y celular) del grupo DAYSA, Técnica Naval y Servicios y SPES Supplier. Sirve para:

- **Buscar** repuestos por PN y marca: muestra quién ya cotizó, a quién se le consultó, quién maneja la marca, el stock propio, lo presupuestado y si el PN figura en un catálogo de fábrica. Arma links de WhatsApp, llamada y mail para cada proveedor.
- **Búsqueda con IA**: busca en la web proveedores alternativos de un PN.
- **Repuestos / Proveedores / Cargar precio**: base de proveedores, contactos y cotizaciones.
- **Servicios**: precios de referencia de overhauls, mano de obra, fletes, etc.
- **Stock propio**: artículos por PN en varios depósitos, con movimientos, fotos y listado PDF.
- **Presupuestos**: presupuestos históricos leídos con IA y emisión de presupuestos nuevos con membrete de DAYSA o Técnica Naval.
- **Catálogos**: manuales de fábrica (EMD 645, CAT, Detroit, Scania, etc.) con sus PN, la página del PDF y la traducción al español.
- **Historial**: todas las búsquedas con su estado.

El README.md del repositorio tiene la descripción funcional completa de cada módulo.

---

## 2. Tecnologías (stack)

| Pieza | Qué se usa | Para qué |
|---|---|---|
| Framework | **Next.js 14** (App Router), React 18, TypeScript | Páginas y API |
| Estilos | Tailwind CSS 3 | Diseño |
| Hosting | **Vercel** (plan gratuito) | Publica la app desde GitHub |
| Base de datos y usuarios | **Supabase** (PostgreSQL + Auth + Storage, plan gratuito) | Datos, login y archivos |
| IA | **API de Anthropic (Claude)** con `@anthropic-ai/sdk` | Búsqueda web de proveedores, lectura de catálogos y presupuestos, traducción |
| PDF | `pdf-lib` (genera PDF), `pdfjs-dist` (lee PDF en el navegador) | Listados, presupuestos, catálogos |
| Excel | `exceljs` | Exportar resultados, leer planillas |
| Word | `word-extractor` | Leer presupuestos viejos en .doc |
| Pruebas | Vitest | `npm test` |

Repositorio: `github.com/santiagomatiasferreira645-ux/David` (rama principal `main`).

Direcciones:

- App publicada (producción): **https://david-two-eta.vercel.app**
- Panel de Supabase: https://supabase.com/dashboard/project/ezfchadhrnduuhpodduh
- Panel de Vercel: https://vercel.com/daysa/david

---

## 3. Cómo funciona por dentro

```
Navegador / app instalada (PWA)
        │
        ▼
Vercel ── Next.js
   ├─ src/middleware.ts        → exige sesión; detecta usuarios "sin precios"
   ├─ Páginas (Server Components)  → leen Supabase con la sesión del usuario
   ├─ Server Actions (acciones.ts) → guardan datos
   └─ API (src/app/api/*)       → IA, PDF, Excel, links firmados
        │                         │
        ▼                         ▼
   Supabase                  API de Anthropic
   (Postgres + RLS,          (solo desde el servidor,
    Auth, Storage)            con ANTHROPIC_API_KEY)
```

Puntos clave:

- **No hay backend propio aparte.** Todo corre en Vercel como funciones de Next.js.
- La app usa **solo la clave pública "anon" de Supabase** más la sesión del usuario. No usa la clave `service_role`. Por eso la seguridad real está en las reglas RLS de la base (ver sección 6).
- La clave de Anthropic se usa **solo del lado del servidor** (nunca lleva `NEXT_PUBLIC_`).
- Las funciones de Vercel en el plan gratuito cortan a los **60 segundos** (`maxDuration = 60` en las rutas de IA).

---

## 4. Carpetas y archivos

```
├── README.md                 Descripción funcional y puesta en marcha
├── docs/MANUAL.md            Este manual
├── .env.example              Nombres de las variables de entorno (sin valores)
├── next.config.mjs           Config de Next (alias de "canvas" para pdf.js)
├── public/                   Íconos, logos, membretes, service worker
│   ├── icono-v2-*.png, icono.svg, apple-touch-icon-v2.png   Íconos de la app instalada
│   ├── logos/                Logos y membretes (DAYSA, Técnica Naval, SPES, EMD)
│   └── sw.js                 Service worker mínimo (no guarda caché)
├── scripts/importar-fase0.ts Genera el SQL de la carga inicial desde fase0_proveedores.xlsx
├── supabase/migrations/      SQL de la base, en orden (0001 … 0014)
├── tests/                    Pruebas de Vitest de la lógica en src/lib
└── src/
    ├── middleware.ts         Login obligatorio y usuarios sin precios
    ├── app/                  Páginas (una carpeta por ruta)
    │   ├── layout.tsx        Encabezado, menú, botón Volver, nombre de la app
    │   ├── manifest.ts       Manifiesto PWA (nombre e íconos al instalar)
    │   ├── page.tsx          Inicio con los 6 botones
    │   ├── login/, cuenta/, auth/callback/, configurar/
    │   ├── buscar/           Búsqueda principal, IA, búsqueda múltiple, fotos del PN
    │   ├── historial/        Búsquedas y su estado
    │   ├── repuestos/, proveedores/, cotizaciones/nueva/  (Cargar precio)
    │   ├── servicios/
    │   ├── stock/            Artículos, depósitos, movimientos, importar, listado PDF
    │   ├── presupuestos/     Históricos (cargar con IA) y emitir
    │   ├── catalogo/         Buscar en catálogos, ver PDF, cargar catálogo nuevo
    │   └── api/              Rutas de servidor (ver tabla abajo)
    └── lib/                  Lógica y acceso a datos
        ├── supabase/         Clientes de Supabase (navegador y servidor) y config
        ├── ia.ts             Búsqueda de proveedores con IA y mensajes de error
        ├── catalogo-ia.ts    Lectura de páginas de catálogos con IA
        ├── catalogo-traduccion.ts  Traducción de catálogos con caché en la base
        ├── presupuesto-ia.ts Lectura de presupuestos históricos con IA
        ├── presupuesto-emitido*.ts  Datos y PDF de presupuestos emitidos
        ├── stock*.ts         Stock y listado PDF
        ├── permisos*.ts      Usuarios sin precios
        ├── busqueda.ts, pn.ts, marcas.ts, contacto.ts, excel.ts …
        └── tipos.ts          Tipos compartidos
```

Rutas de API (`src/app/api`):

| Ruta | Qué hace |
|---|---|
| `sugerencias-ia` | Búsqueda de proveedores con IA (guarda el resultado 30 días) |
| `catalogo` | Lee con IA una tanda de páginas de un catálogo y guarda los PN |
| `presupuestos` | Lee con IA un presupuesto histórico subido |
| `presupuestos/emitidos/vista` | Vista previa del PDF de un presupuesto sin guardar |
| `presupuestos/emitidos/[id]/pdf` | PDF de un presupuesto emitido |
| `presupuestos/emitidos/[id]/enlace` | Sube el PDF y devuelve un link firmado (7 días) |
| `stock/pdf` | Listado de stock en PDF |
| `stock/pdf/enlace` | Sube el listado y devuelve un link firmado (7 días) |
| `busqueda-multiple` | Resumen de una lista de PN |
| `exportar` | Excel de resultados de búsqueda |
| `contacto-realizado` | Registra que se contactó a un proveedor |

Convención del código: nombres en castellano, comentarios cortos que explican el porqué. Las páginas leen datos en el servidor; las escrituras van por Server Actions (`acciones.ts`) o por las rutas de API.

---

## 5. Modelo de datos (tablas)

Todas en el esquema `public` de Supabase. La función `normalizar_pn(texto)` (0001) pasa el PN a mayúsculas sin guiones, espacios ni puntos ("8N-7005" → "8N7005"); casi todas las tablas con PN tienen la columna calculada `pn_normalizado` para buscar sin importar cómo se escribió. Las búsquedas por texto usan índices `pg_trgm`.

| Tabla | Migración | Qué guarda |
|---|---|---|
| `proveedores` | 0001 | Empresas proveedoras (id tipo P0001), país, zona horaria, idioma, marcas, web |
| `contactos` | 0001 | Personas de cada proveedor: mail, teléfono, WhatsApp, canal preferido |
| `busquedas` | 0001 | Cada búsqueda (PN, marca, cantidad, cliente, estado abierta/cotizada/comprada/perdida) |
| `cotizaciones` | 0001 | Precios recibidos (PN, precio, moneda, incoterm, plazo, proveedor) |
| `consultas_pn` | 0001 | PN que se le pidieron a un proveedor aunque no haya precio |
| `contactos_realizados` | 0001 | Cada WhatsApp/mail/llamada iniciado desde la app |
| `sugerencias_ia` | 0002 | Resultado de la búsqueda con IA por PN (jsonb), para no repetirla |
| `catalogo_pn` | 0004 | PN de los catálogos: descripción, lista (P.L.), título, página del PDF |
| `catalogos` | 0005 | Catálogos cargados (nombre, archivo PDF, páginas leídas, estado) |
| `depositos` | 0006 | Depósitos del stock |
| `stock_articulos` | 0006 | Artículos por PN + marca + condición, costo y precio de venta |
| `stock_existencias` | 0006 | Cantidad de cada artículo en cada depósito (la mantiene un trigger) |
| `stock_movimientos` | 0006 | Ingresos, egresos, transferencias y ajustes |
| `presupuestos` | 0007, 0012 | Presupuestos históricos (importados) y emitidos (`origen`) |
| `presupuesto_items` | 0007, 0012 | Renglones de cada presupuesto (repuesto o servicio) |
| `servicios` | 0008 | Servicios con precio de referencia (propios o de talleres) |
| `catalogo_traducciones` | 0013 | Traducción al español de cada texto de catálogo (caché) |
| `perfiles` | 0014 | Mails con rol especial (`sin_precios`) |
| `clientes`, `clientes_contactos`, `ventas`, … | 0009 (no está en `main`) | Base de clientes. Ver nota abajo |

Vistas (0014): `cotizaciones_sin_precio`, `stock_articulos_sin_precio`, `servicios_sin_precio`, `presupuestos_proveedor`. Son las mismas tablas con las columnas de precio vacías, para los usuarios sin precios.

Trigger: `aplicar_movimiento_stock()` en `stock_movimientos`. Cada movimiento suma o resta en `stock_existencias`. **La cantidad de stock nunca se edita a mano**: se carga un movimiento de ajuste.

Espacios de Storage (todos privados, solo usuarios con sesión):

| Bucket | Migración | Contenido |
|---|---|---|
| `imagenes-pn` | 0003 | Fotos de referencia por PN y fotos de artículos de stock (`stock/<id>`) |
| `catalogos` | 0004 | PDF de los manuales de fábrica |
| `presupuestos` | 0007 | Archivos originales de presupuestos históricos |
| `listados` | 0011 | PDF de listados de stock y presupuestos emitidos que se mandan por link |

**Nota sobre clientes (0009):** la base de clientes está en el PR #19, que sigue abierto y no está en `main`. El código de presupuestos consulta la tabla `clientes` si existe y funciona igual si no existe. Antes de mergear ese PR hay que revisar si la tabla ya se creó en Supabase (Table Editor) para no correr dos veces la carga inicial.

---

## 6. Seguridad: RLS, usuarios y roles

### Reglas de la base (RLS)

- Todas las tablas tienen RLS activado con la regla **"usuarios internos"**: cualquier usuario con sesión iniciada (`authenticated`) puede leer y escribir todo; sin sesión, nada.
- No hay registro público. Solo entra quien el administrador crea en Supabase.
- `src/middleware.ts` redirige a `/login` a quien no tenga sesión (menos `/login`, `/auth` y `/configurar`).

### Usuarios "sin precios" (migración 0014)

Para cuentas que solo cargan datos (hoy `daysamantenimiento@gmail.com`).

- Tabla `perfiles` (email, rol). Quien no está en la tabla ve todo. Solo se cambia desde el SQL Editor; la app no puede escribirla.
- Función `es_sin_precios()`: devuelve true si el mail de la sesión tiene rol `sin_precios`.
- Reglas **restrictivas** "sin precios" en `cotizaciones`, `stock_articulos`, `servicios`, `presupuestos` y `presupuesto_items`: esos usuarios no pueden leerlas ni tocarlas. También se les bloquean los buckets `presupuestos` y `listados`.
- En la app: el middleware consulta `es_sin_precios()` en cada pedido; si es true, no deja entrar a `/presupuestos`, `/cotizaciones`, `/api/presupuestos`, `/api/exportar` y `/api/stock/pdf/enlace` (`src/lib/permisos-base.ts`), y marca el pedido con el encabezado `x-sin-precios`. `src/lib/supabase/servidor.ts` cambia entonces las tablas con precios por sus vistas sin precio. La pantalla oculta columnas y botones de precio.
- La protección real es la de la base: aunque alguien llame a la API de Supabase directo con su sesión, no recibe precios.

Agregar o sacar a alguien (funciona aunque la cuenta todavía no exista):

```sql
insert into perfiles (email, rol) values ('mail@delusuario.com', 'sin_precios')
on conflict (email) do update set rol = excluded.rol;

delete from perfiles where email = 'mail@delusuario.com';
```

Si se agrega una tabla nueva con precios, hay que sumarla a la lista de la sección 2 de `0014_usuarios_sin_precios.sql`, crear su vista sin precio y agregarla en `VISTAS_SIN_PRECIO` de `src/lib/permisos-base.ts`.

---

## 7. Variables de entorno

Se cargan en Vercel (Project → Settings → Environment Variables) y, para trabajar en la compu, en `.env.local` (copiando `.env.example`). Nunca se suben al repositorio.

| Variable | Dónde se consigue | Uso |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API | Dirección del proyecto |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API (clave "anon"/"publishable") | Clave pública; la seguridad la da RLS |
| `ANTHROPIC_API_KEY` | platform.claude.com → Settings → API Keys | IA. Solo servidor, nunca con `NEXT_PUBLIC_` |

Si faltan las dos de Supabase, la app redirige a `/configurar`. Si falta la de Anthropic, las funciones de IA muestran "Falta la clave de Anthropic en Vercel" y el resto de la app funciona igual.

**Después de cambiar una variable en Vercel hay que hacer Redeploy**: las variables se leen al publicar, no en caliente.

---

## 8. Trabajar en la compu (local)

Requisitos: Node.js 20 o más nuevo y git.

```bash
git clone https://github.com/santiagomatiasferreira645-ux/David.git
cd David
cp .env.example .env.local     # completar con los valores de Supabase y Anthropic
npm install
npm run dev                    # http://localhost:3000
npm test                       # pruebas (Vitest)
npm run build                  # verifica que compila igual que en Vercel
npm run lint
```

Ojo: en local se trabaja **contra la misma base de Supabase de producción** (no hay base de pruebas). Lo que se borre en local se borra de verdad. Si hace falta una base de pruebas, se crea otro proyecto en Supabase, se corren todas las migraciones y se apunta `.env.local` a ese proyecto.

Para que el login funcione en local, en Supabase → Authentication → URL Configuration agregar `http://localhost:3000` a "Redirect URLs".

---

## 9. Publicar (Vercel)

### Flujo normal

1. Cada cambio va en una rama y un Pull Request en GitHub.
2. Vercel crea una **vista previa** por cada rama (dirección tipo `david-git-<rama>-daysa.vercel.app`, pide sesión de Vercel). Sirve para revisar antes de mergear. Usa la misma base de datos real.
3. Al mergear en `main`, Vercel publica solo y la versión nueva pasa a **producción** (david-two-eta.vercel.app) en 1 o 2 minutos.

### Dos proyectos en Vercel: `david` y `david-oeyf`

En la cuenta de Vercel (equipo "daysa") hay dos proyectos conectados al mismo repositorio:

- **`david`**: es el que publica **david-two-eta.vercel.app**. Es el que importa. Sus variables de entorno son las que usa la app.
- **`david-oeyf`**: un segundo proyecto creado aparte (su dirección es `david-oeyf-daysa.vercel.app`, protegida con login de Vercel). No es el que usan los usuarios.

Recomendación: si no se usa, borrar `david-oeyf` (Settings → General → Delete Project) para evitar confusiones y builds duplicados. Mientras exista, cuando se cambie una variable conviene cambiarla en los dos.

### Promote to Production (cuando la app no se actualiza)

El 2/12/2026 un merge (PR #43) se publicó pero **no pasó solo a producción**: la app seguía mostrando la versión vieja. Se arregla así:

1. Entrar a https://vercel.com/daysa/david/deployments
2. Buscar el deployment más nuevo de `main` (la fila "Merge pull request #…", con estado Ready).
3. Tocar los tres puntos (⋯) de esa fila → **Promote to Production** → confirmar.
4. Esperar un minuto y recargar la app (Ctrl+Shift+R).

Cómo saber qué versión está en producción: en Deployments, la fila con la etiqueta **Production / Current** muestra el commit. Debe coincidir con el último commit de `main` en GitHub.

Si pasa seguido, revisar en Settings → Git que **Production Branch** sea `main`, y en Settings → Environments → Production que no esté activada una opción que impida promover automáticamente.

### Volver atrás (rollback)

Si una versión nueva rompe algo: en Deployments, buscar el último deployment que andaba bien → ⋯ → **Promote to Production** (o "Instant Rollback"). Después se arregla el código con calma y se vuelve a publicar.

### Límites del plan gratuito

- Funciones: hasta 60 segundos. Por eso la IA corta a los 52 s y los catálogos se leen de a tandas de páginas.
- Si la app crece en uso, conviene el plan Pro de Vercel.

---

## 10. Migraciones SQL (cambios en la base)

No hay herramienta automática de migraciones: **cada archivo de `supabase/migrations/` se corre a mano** en Supabase → SQL Editor → New query → pegar el contenido completo → Run.

Orden (base nueva desde cero):

| # | Archivo | Qué hace |
|---|---|---|
| 1 | `0001_inicial.sql` | Proveedores, contactos, búsquedas, cotizaciones, RLS |
| 2 | `0002_sugerencias_ia.sql` | Caché de la búsqueda con IA |
| 3 | `0003_imagenes_pn.sql` | Bucket de fotos |
| 4 | `0004_catalogo.sql` | Tabla de PN de catálogos y bucket `catalogos` |
| 5 | `0005_catalogos.sql` | Catálogos cargados desde la app |
| 6 | `0006_stock.sql` | Stock propio y su trigger |
| 7 | `0007_presupuestos.sql` | Presupuestos históricos y bucket |
| 8 | `0008_servicios.sql` | Servicios |
| 9 | `0009_clientes.sql` | (opcional, rama del PR #19) Clientes |
| 10 | `0010_servicios_desde_presupuestos.sql` | Copia servicios desde presupuestos ya leídos |
| 11 | `0011_listados.sql` | Bucket `listados` |
| 12 | `0012_presupuestos_emitidos.sql` | Columnas para presupuestos emitidos |
| 13 | `0013_catalogo_traducciones.sql` | Caché de traducciones |
| 14 | `0014_usuarios_sin_precios.sql` | Perfiles, usuarios sin precios, vistas |

Además, la carga de datos inicial (no está en el repositorio porque tiene datos de contactos) está en la carpeta de archivos del proyecto, `guia/`: `2_cargar_datos_fase0.sql` (proveedores), `6_catalogo_emd645_parte1..3.sql` (PN del EMD 645), `7_clientes_inicial.sql` (clientes, después de 0009). Hay una copia en el respaldo.

Reglas para escribir una migración nueva:

- Número siguiente (`0015_...sql`) y comentario arriba explicando qué hace y cómo se corre.
- Que se pueda correr dos veces sin romper: `create table if not exists`, `add column if not exists`, `drop policy if exists` antes de `create policy`, `on conflict do nothing`.
- Toda tabla nueva con `enable row level security` y su política "usuarios internos". Si tiene precios, sumarla a 0014 (ver sección 6).
- Terminar con `notify pgrst, 'reload schema';` si se crean vistas o columnas que la app usa enseguida.
- **Correr el SQL en Supabase antes de mergear** el código que lo usa; si no, la app nueva falla al buscar columnas que no existen.
- Antes de un borrado masivo, hacer copia: `create table respaldo_x_AAAAMMDD as table x;`.

---

## 11. App instalable (PWA) e ícono

- `src/app/manifest.ts`: nombre ("GESTIÓN DAYSA / TÉCNICA NAVAL"), nombre corto, colores e íconos.
- `public/sw.js`: service worker mínimo. **No guarda nada en caché** (todo se pide a internet), así nunca queda una versión vieja de las páginas. Existe solo porque Chrome en Android lo exige para instalar la app con su ícono. Lo registra `src/app/registrar-sw.tsx`.
- Íconos: `public/icono-v2-192.png`, `icono-v2-512.png`, `icono-v2-maskable-512.png`, `apple-touch-icon-v2.png` (iPhone) e `icono.svg`.
- **Si se cambia el ícono, cambiar el nombre del archivo** (v2 → v3) en `public/`, `manifest.ts` y `layout.tsx`. Los celulares y Windows guardan el ícono por nombre de archivo y no lo vuelven a bajar si el nombre no cambia.
- El nombre visible y el ícono de una app **ya instalada** no se actualizan solos: hay que desinstalarla y volver a instalarla (ver problema 12.3).

Instalar: abrir https://david-two-eta.vercel.app en Chrome → ícono "Instalar" en la barra de direcciones (PC) o menú ⋮ → "Agregar a pantalla principal" (Android). En iPhone: Safari → Compartir → "Agregar a inicio".

---

## 12. IA (API de Anthropic)

Una sola clave, `ANTHROPIC_API_KEY`, para todo. Los modelos están fijados en el código:

| Uso | Archivo | Modelo |
|---|---|---|
| Búsqueda de proveedores en la web | `src/lib/ia.ts` | `claude-opus-5-5` |
| Lectura de presupuestos históricos | `src/lib/presupuesto-ia.ts` | `claude-opus-5-5` |
| Lectura de páginas de catálogos | `src/lib/catalogo-ia.ts` | `claude-sonnet-5-5` |
| Traducción de catálogos | `src/lib/catalogo-traduccion.ts` | `claude-haiku-5-5` |

Si Anthropic retira un modelo, se cambia el nombre en esa constante. Los modelos vigentes están en la documentación de Anthropic (docs.claude.com → Models).

### Búsqueda con IA (`src/lib/ia.ts`, `src/app/api/sugerencias-ia/route.ts`)

- Usa la herramienta de **búsqueda web** del lado de Anthropic (`web_search_20260209`, hasta 5 búsquedas por consulta) y una herramienta propia `entregar_proveedores` con esquema estricto, por la que la IA devuelve la lista (máx. 8 proveedores).
- Si la respuesta queda en pausa (`pause_turn`) se reenvía; si la IA termina sin usar la herramienta, se le pide una vez que entregue. Corta a los 52 s para no chocar con el límite de 60 s de Vercel.
- El resultado se guarda en `sugerencias_ia` y se reutiliza **30 días** (`DIAS_VIGENCIA`). "Buscar de nuevo" fuerza una búsqueda nueva.
- Cuando no hay resultados, la tarjeta muestra una línea "Detalle" (cuántas búsquedas hizo, errores, cómo terminó) para diagnosticar.
- Los errores de la API se traducen a mensajes claros en `explicarErrorIA()` (clave inválida, sin crédito, límite de uso, búsqueda web deshabilitada, tiempo agotado).
- La búsqueda web tiene que estar habilitada en la organización de Anthropic (platform.claude.com → Settings → Privacidad/Capacidades → Web search).

### Cambiar (rotar) la clave de IA

Hacerlo si la clave se filtró, si da "no es válida o fue revocada", o como rutina.

1. platform.claude.com → Settings → **API Keys** → **Create Key** (nombre: "app repuestos"). Copiarla en el momento: después no se vuelve a mostrar.
2. Vercel → proyecto **david** → Settings → Environment Variables → `ANTHROPIC_API_KEY` → ⋯ → Edit → pegar la nueva → Save. Hacer lo mismo en la fila de Preview si existe (y en `david-oeyf` mientras exista).
3. Deployments → ⋯ del último deployment de producción → **Redeploy**.
4. Probar una búsqueda con IA ("Buscar de nuevo").
5. Recién entonces borrar la clave vieja en platform.claude.com.

El saldo de la cuenta se carga en platform.claude.com → Billing. Conviene poner un límite de gasto mensual y una alerta.

### Lectura de catálogos y su traducción

- **Cargar catálogo** (`/catalogo/cargar`): el navegador sube el PDF al bucket `catalogos`, extrae el texto de cada página con pdf.js y manda tandas de páginas a `/api/catalogo`, que las pasa a la IA y guarda los PN en `catalogo_pn`. `catalogos.pagina_procesada` permite retomar si se corta.
- **Traducción** (`src/lib/catalogo-traduccion.ts`): al mostrar resultados, cada descripción y título se busca primero en `catalogo_traducciones`. Lo que falta (hasta 150 textos por pedido) se traduce con IA y se guarda. Así cada texto se traduce **una sola vez** y no se vuelve a pagar. Si la tabla no existe o no hay clave, la página se ve igual sin traducción.
- Para corregir una traducción mala: editar la fila en Supabase → Table Editor → `catalogo_traducciones`, o borrarla para que se vuelva a traducir.
- El glosario de términos (ASM = conjunto, liner = camisa, etc.) está en el texto `SISTEMA` del mismo archivo.

---

## 13. Usuarios y contraseñas (Supabase Auth)

Se entra solo con mail y contraseña. **No se mandan mails** (el correo de Supabase gratis es poco confiable), así que no se usa "invitar" ni "recuperar contraseña por mail".

Usuarios: https://supabase.com/dashboard/project/ezfchadhrnduuhpodduh/auth/users

**Crear un usuario:** Add user → **Create new user** → mail + contraseña → tildar **Auto Confirm User** → Create. Pasarle la contraseña a la persona; después la puede cambiar en **Mi cuenta** dentro de la app.

**Cambiar la contraseña de alguien** (SQL Editor):

```sql
update auth.users
set encrypted_password = crypt('ContraseñaNueva', gen_salt('bf')),
    email_confirmed_at = coalesce(email_confirmed_at, now())
where lower(email) = 'mail@delusuario.com'
returning email;
```

Si devuelve "No rows returned", ese mail no existe: ver los que hay con `select email from auth.users order by email;`.

**Dar de baja:** borrar el usuario en Authentication → Users. Si estaba en `perfiles`, borrarlo también de ahí.

En Authentication → URL Configuration, el **Site URL** tiene que ser la dirección de la app (https://david-two-eta.vercel.app).

---

## 14. Problemas comunes y cómo se arreglan

### 14.1 "La clave de IA (ANTHROPIC_API_KEY) cargada en Vercel no es válida o fue revocada"

La clave se borró, venció o se copió mal. Crear una nueva y cargarla en Vercel con Redeploy (sección 12, "Cambiar la clave"). Revisar que se cargó en el proyecto **david** (el de david-two-eta), que no quedaron espacios al principio o al final y que se hizo Redeploy.

Otros mensajes de la tarjeta de IA:

- "se quedó sin crédito" → cargar saldo en platform.claude.com → Billing.
- "La búsqueda web no está habilitada" → activarla en la configuración de la organización en platform.claude.com.
- "tardó más de lo que permite el servidor (60 s)" → reintentar; si es constante, bajar `max_uses` en `ia.ts`.
- 0 resultados sin error → mirar la línea "Detalle" y tocar "Buscar de nuevo" (el resultado guardado puede ser viejo).

### 14.2 Hice merge pero la app sigue igual (producción no actualizada)

1. Recargar forzando: Ctrl+Shift+R (o cerrar y abrir la app instalada).
2. Abrir la app en Chrome normal, no la instalada. Si ahí también se ve vieja, el problema es Vercel.
3. En https://vercel.com/daysa/david/deployments, ver si el último deployment de `main` terminó (Ready) o falló (Error → abrir el log del build).
4. Si está Ready pero no es el de producción: ⋯ → **Promote to Production** (sección 9).
5. Si el build falló: correr `npm run build` en la compu para ver el error, arreglarlo y volver a mergear.

### 14.3 La app instalada muestra el nombre o el ícono viejo ("Buscador de repuestos")

El nombre y el ícono se guardan al instalar. Desinstalar la app (en PC: abrir la app → ⋮ → Desinstalar; en Android: mantener apretado el ícono → Desinstalar), abrir https://david-two-eta.vercel.app en Chrome, comprobar que se ve la versión nueva y volver a instalar. Si se cambia el ícono en el código, renombrar los archivos (sección 11).

### 14.4 No puedo entrar / "Mail o contraseña incorrectos"

- Ver si el mail existe en Authentication → Users (sin errores de tipeo).
- Poner una contraseña nueva con el SQL de la sección 13 y escribirla a mano (el navegador puede tener guardada una vieja).
- "Email not confirmed": correr el mismo SQL (confirma el mail).
- "Demasiados intentos": esperar unos minutos.

### 14.5 La app no carga nada / "Supabase pausó el proyecto"

En el plan gratuito, Supabase pausa el proyecto tras 7 días sin uso. Entrar al panel de Supabase y tocar **Restore project** (tarda unos minutos; hay 90 días de plazo). Para evitarlo: pasar a Supabase Pro o programar una consulta automática cada pocos días.

### 14.6 Error al guardar después de un cambio ("column … does not exist", "relation … does not exist")

Falta correr la migración SQL que acompaña al cambio. Ver qué migración agrega esa tabla o columna en `supabase/migrations/` y correrla en el SQL Editor.

### 14.7 El SQL Editor da error al pegar un archivo

- Se pegó el nombre del archivo y no su contenido: abrir el .sql, copiar todo y pegar.
- Revisar que se está en el proyecto correcto (`ezfchadhrnduuhpodduh`).
- Las migraciones se pueden volver a correr; si una falla a la mitad, se corrige y se corre entera de nuevo.

### 14.8 Un usuario "sin precios" ve precios, o uno normal no los ve

Revisar la tabla `perfiles` (`select * from perfiles;`). El mail tiene que estar en minúsculas. Los cambios rigen desde el próximo pedido; si no, cerrar sesión y volver a entrar.

### 14.9 El stock da error "violates check constraint" al cargar un egreso

El egreso deja el saldo en negativo (no se permite). Cargar primero un ingreso o un ajuste.

### 14.10 La vista previa de Vercel pide aprobación / login

Las direcciones `david-git-...-daysa.vercel.app` y `david-oeyf-daysa.vercel.app` están protegidas con login de Vercel. Es normal: los usuarios usan siempre https://david-two-eta.vercel.app. Se puede apagar en Settings → Deployment Protection → Vercel Authentication.

---

## 15. Respaldo y recuperación

### Código

Está en GitHub. Además, hay un zip con el código y todos los SQL en la carpeta `backup/` de los archivos del proyecto.

### Datos (lo más importante)

El código se puede reconstruir; **los datos no**. Hacer un respaldo de la base al menos una vez por mes:

- **Desde el panel:** Supabase → Database → **Backups**. En el plan gratuito no hay copias automáticas descargables; en Pro hay copias diarias.
- **Con pg_dump** (desde una compu con PostgreSQL instalado): en Supabase → **Connect** copiar la "Session pooler connection string" (lleva la contraseña de la base; no compartirla) y correr:

  ```bash
  pg_dump "<connection string>" --schema=public --no-owner --no-privileges -Fc -f respaldo_AAAA-MM-DD.dump
  pg_dump "<connection string>" --schema=public --schema-only -f esquema_AAAA-MM-DD.sql
  ```

  O con la CLI de Supabase: `supabase db dump --db-url "<connection string>" -f esquema.sql` y `supabase db dump --db-url "<connection string>" --data-only -f datos.sql`.

- **Rápido, tabla por tabla:** Table Editor → abrir la tabla → Export → CSV.
- **Archivos (Storage):** los PDF y fotos de los buckets no entran en pg_dump; se bajan desde Storage en el panel.
- Los usuarios (`auth.users`) se pueden incluir agregando `--schema=auth` al pg_dump.

### Restaurar en un proyecto nuevo

1. Crear un proyecto nuevo en Supabase.
2. Restaurar el dump (`pg_restore --no-owner -d "<connection string nueva>" respaldo.dump`) **o**, si no hay dump, correr las migraciones 0001 a 0014 en orden y después las cargas de `guia/`.
3. Volver a subir los PDF de catálogos y demás archivos a sus buckets.
4. Crear los usuarios y correr de nuevo los `insert into perfiles`.
5. Cambiar `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` en Vercel y hacer Redeploy.

---

## 16. Checklist para hacer un cambio sin romper nada

1. Crear una rama desde `main`.
2. Si el cambio toca la base: escribir la migración nueva (sección 10).
3. `npm test` y `npm run build` sin errores.
4. Abrir el PR; revisar la vista previa de Vercel.
5. Correr la migración en Supabase (antes del merge).
6. Mergear y verificar que producción tomó la versión nueva (sección 9).
7. Actualizar el README y este manual si cambió algo de lo que describen.

## 17. Cuentas y accesos que hay que conservar

Sin estos accesos no se puede mantener la app. Guardarlos en un gestor de contraseñas de la empresa, no en este documento:

- **GitHub**: dueño del repositorio `santiagomatiasferreira645-ux/David`.
- **Vercel**: equipo "daysa" (tiene verificación en dos pasos; guardar los códigos de recuperación).
- **Supabase**: cuenta dueña del proyecto `ezfchadhrnduuhpodduh` y la contraseña de la base (Database password).
- **Anthropic** (platform.claude.com): organización con la clave de la API y el saldo.
- **Dominio** (si se activa `repuestos.daysa.com.py`): acceso al DNS en Hosting Paraguay.
