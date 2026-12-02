# Buscador de repuestos

App web para buscar repuestos navales por PN y marca. Devuelve los proveedores que ya cotizaron ese PN, los que fueron consultados y los que manejan la marca, con links directos de WhatsApp, llamada y mail (el mensaje de consulta sale armado en español, inglés o portugués según el proveedor). Cada búsqueda, contacto y precio queda en el historial.

Funciona en PC y celular (se puede agregar a la pantalla de inicio). Está hecha con Next.js y Supabase.

## Qué hace

- **Buscar**: PN + marca + cantidad. Ordena primero quien ya cotizó ese PN (con el último precio y la fecha), después a quien ya se le consultó y por último quien maneja la marca. Muestra la hora local del proveedor y si está en horario comercial.
- **Búsqueda con IA**: si el PN no está registrado en la base, la IA busca en la web proveedores alternativos (con el PN exacto, distribuidores de la marca, usados o reacondicionados) y muestra sus contactos. Con un botón se agregan a la base. Si el PN ya está registrado, la búsqueda con IA queda disponible con un botón. Los resultados se guardan 30 días para no repetir la consulta.
- **Marcas equivalentes**: CAT y Caterpillar, GE y General Electric, Wärtsilä y Wartsila, etc. se tratan como la misma marca (lista en `src/lib/marcas.ts`).
- **Fotos de referencia del PN**: en los resultados se agregan fotos del repuesto (desde el celular se puede sacar la foto en el momento). Quedan guardadas por PN y aparecen cada vez que se lo busca.
- **Catálogos de fábrica**: se cargan desde la app subiendo el PDF del manual; la IA lee cada página y arma la lista de PN con su descripción y página. El primero es el EMD 645: los 6.781 PN del catálogo de repuestos 302 (motores de 8, 12, 16 y 20 cilindros) con su descripción, lista (P.L.) y página. Se busca por PN o por descripción en inglés, y cada resultado abre la página del manual. Debajo de cada descripción aparece su traducción al español (en verde), que se hace con IA la primera vez y queda guardada. Al buscar un PN también aparece si figura en el catálogo. Las descripciones salen de un escaneo con reconocimiento de texto y pueden tener errores de tipeo.
- **Presupuestos históricos**: se suben presupuestos viejos (PDF, fotos, Excel o CSV), los nuestros a clientes y los que nos mandaron proveedores o talleres. La IA reconoce de quién es, la fecha, el cliente o proveedor, y cada renglón con su PN, marca, cantidad y precio; los renglones de servicios pasan también al módulo de Servicios. En Presupuestos se busca por PN, descripción, motor, cliente o proveedor y aparece el precio de referencia con su fecha, pensado para consultarlo desde el celular. Al buscar un PN también aparece lo que ya se presupuestó.
- **Servicios**: overhauls, reparaciones, mano de obra, rectificados, fletes y demás trabajos presupuestados, tanto los nuestros como los que nos cotizaron talleres y proveedores parceros. Se busca por texto (ej. "overhaul 16-645") y arriba aparece el precio de referencia: rango, cantidad de presupuestos y el último, por moneda y por unidad (no mezcla precios por hora con precios por servicio). También se ven en la ficha de cada proveedor. Los presupuestos históricos que lee la IA cargan sus servicios en la misma tabla.
- **Stock propio**: artículos de cualquier marca por PN (nuevo, OEM, alternativo, usado o reacondicionado), con la cantidad en cada depósito, el estante, el costo y el precio de referencia. Se cargan ingresos, egresos, transferencias entre depósitos y ajustes de inventario, y cada movimiento queda registrado. La carga inicial se hace pegando la planilla de Excel. Cada artículo tiene sus propias fotos (el estado real de esa pieza, se pueden sacar con el celular) y, si el PN figura en un catálogo de fábrica, la ficha muestra la hoja del manual con el PN marcado. Al buscar un PN, si lo tenemos aparece arriba con la cantidad y el precio. En Stock > Listado PDF se genera el listado de un depósito (o de todos) para mandar a clientes, con el logo de la empresa del grupo que se elija y, si se quiere, el precio de referencia; nunca muestra costos ni proveedores. Desde ahí mismo se envía al cliente: en el celular "Compartir PDF" lo adjunta en WhatsApp o mail, y los botones WhatsApp y Mail mandan un mensaje con un link al PDF que vence a los 7 días.
- **Emitir presupuesto**: en Presupuestos > Emitir presupuesto se arma un presupuesto con la hoja membretada de DAYSA o de Técnica Naval y Servicios, con su firma. Hay tres tipos: repuestos (tabla con ítem, PN, descripción, cantidad, precio unitario y valorizado = cantidad × precio; el total es la suma del valorizado), repuestos + mano de obra / costos logísticos (la tabla y un cuadro de detalle con su precio) y servicios (solo el detalle con el precio a la derecha). Abajo van las condiciones: tiempo de entrega, plazo de pago (30, 45 o 60 días), mantenimiento de oferta, aclaraciones y lugar de entrega. Valores en USD con "PRECIOS IVA INCLUIDO". Se pueden pegar filas de Excel en la tabla, ver el PDF antes de guardar y mandarlo al cliente por WhatsApp o mail como el listado de stock. Queda guardado junto a los presupuestos históricos (aparece al buscar el PN) y la mano de obra pasa a Servicios.
- **Descargar Excel**: una fila por proveedor, con links de WhatsApp, llamada y mail, y una columna de estado para seguir la consulta.
- **Historial**: todas las búsquedas con su estado (abierta, cotizada, comprada, perdida).
- **Proveedores**: ficha con contactos y todos los precios registrados.
- **Cargar precio**: registra una cotización recibida; si viene de una búsqueda, la marca como cotizada.

## Puesta en marcha

1. **Supabase**: crear el proyecto, abrir SQL Editor y ejecutar `supabase/migrations/0001_inicial.sql`.
2. **Datos de la fase 0**: ejecutar en el SQL Editor el archivo generado con
   `npm run importar -- fase0_proveedores.xlsx > importar.sql`.
   Se corre una sola vez. Ese archivo tiene datos de contactos: no lo subas al repositorio.
3. **Usuarios**: en Supabase, Authentication > Users > Add user > Create new user, uno por cada persona, con su mail, una contraseña y tildando Auto Confirm User. Se entra solo con mail y contraseña (no se mandan mails); cada uno puede cambiar su contraseña desde Mi cuenta. Si alguien se la olvida, el administrador le pone una nueva desde el SQL Editor de Supabase:

   ```sql
   update auth.users
   set encrypted_password = crypt('ContraseñaNueva123', gen_salt('bf'))
   where email = 'mail@delusuario.com';
   ```
   En Authentication > URL Configuration, poner la dirección de la app como Site URL.
4. **Vercel**: importar este repositorio y cargar en Environment Variables
   `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Supabase > Project Settings > API).
5. **Búsqueda con IA**: ejecutar `supabase/migrations/0002_sugerencias_ia.sql` en el SQL Editor, crear una clave en console.anthropic.com
   y cargarla en Vercel como `ANTHROPIC_API_KEY` (sin `NEXT_PUBLIC_`: queda solo en el servidor). Después, Redeploy.
6. **Fotos de referencia**: ejecutar `supabase/migrations/0003_imagenes_pn.sql` en el SQL Editor (crea el espacio privado `imagenes-pn` en Storage).
7. **Catálogo EMD 645**: ejecutar `supabase/migrations/0004_catalogo.sql` y después los archivos con los PN del catálogo (se generan aparte con el PDF, no están en el repositorio). Subir el PDF en Storage > `catalogos` con el nombre `emd-645-catalogo-302.pdf`.
8. **Cargar más catálogos desde la app**: ejecutar `supabase/migrations/0005_catalogos.sql`. Después, en Catálogos > Cargar catálogo se elige el PDF; la app lo guarda, lee cada página con IA (usa la misma `ANTHROPIC_API_KEY`) y agrega sus PN.

9. **Presupuestos históricos**: ejecutar `supabase/migrations/0007_presupuestos.sql` (crea las tablas y el espacio privado `presupuestos` en Storage). Usa la misma `ANTHROPIC_API_KEY`. Para que los servicios se copien al módulo de Servicios, ejecutar también su migración (`0008_servicios.sql`). Si se leyeron presupuestos antes de crear Servicios, después de `0008` ejecutar `0010_servicios_desde_presupuestos.sql` para pasar esos servicios.
10. **Servicios**: ejecutar `supabase/migrations/0008_servicios.sql` (conviene después de `0007_presupuestos.sql`, así queda el vínculo con el presupuesto original).
11. **Stock propio**: ejecutar `supabase/migrations/0006_stock.sql`. Crea un "Depósito principal"; los demás se agregan en Stock > Depósitos. Las fotos usan el espacio `imagenes-pn` de la migración 0003.

12. **Enviar listados de stock por link**: ejecutar `supabase/migrations/0011_listados.sql` (crea el espacio privado `listados` en Storage). Sin esto, "Compartir PDF" funciona igual; solo los botones WhatsApp y Mail necesitan el link.

13. **Emitir presupuesto**: ejecutar `supabase/migrations/0012_presupuestos_emitidos.sql`. Para mandar el PDF por link usa el espacio `listados` de la migración 0011.

14. **Traducción de los catálogos**: ejecutar `supabase/migrations/0013_catalogo_traducciones.sql`. Debajo del texto del manual aparece la traducción al español en verde. Cada descripción se traduce con IA una sola vez (usa la misma `ANTHROPIC_API_KEY`) y queda guardada en la base.

15. **Usuarios sin precios** (para cuentas que solo cargan datos): ejecutar `supabase/migrations/0014_usuarios_sin_precios.sql`. Ya deja a `daysamantenimiento@gmail.com` en ese grupo. Esos usuarios usan Buscar, Repuestos, Proveedores, Servicios, Stock y Catálogos y pueden cargar datos, pero no ven ningún precio ni costo, no ven Presupuestos ni Cargar precio, y el listado de stock en PDF les sale sin precios. Se controla en la base (la base no les devuelve precios aunque la consulten directo), no solo en la pantalla. Para sumar o sacar a alguien se usa su mail, aunque la cuenta todavía no exista:

    ```sql
    insert into perfiles (email, rol) values ('mail@delusuario.com', 'sin_precios') on conflict (email) do update set rol = excluded.rol;
    delete from perfiles where email = 'mail@delusuario.com';
    ```

## Manual técnico

Para mantener o reparar la app (arquitectura, base de datos, permisos, publicación en Vercel, IA y problemas comunes) ver [docs/MANUAL.md](docs/MANUAL.md).

## Desarrollo

```bash
cp .env.example .env.local   # completar con los datos de Supabase
npm install
npm run dev                  # http://localhost:3000
npm test                     # pruebas
```
