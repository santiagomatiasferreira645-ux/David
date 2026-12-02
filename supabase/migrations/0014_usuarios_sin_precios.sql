-- Usuarios "sin precios": pueden usar la app para cargar datos (stock, proveedores, catálogos, servicios, fotos)
-- pero no ven ningún precio ni costo, ni los presupuestos. Se controla en la base, no solo en la pantalla:
-- aunque alguien consulte la base directo con su sesión, no recibe precios.
-- Se ejecuta una vez en Supabase: SQL Editor > New query > pegar este archivo > Run. Se puede correr de nuevo sin problema.
--
-- Para agregar o sacar un usuario de este grupo se usa su mail (sirve aunque la cuenta todavía no exista):
--   insert into perfiles (email, rol) values ('mail@delusuario.com', 'sin_precios') on conflict (email) do update set rol = excluded.rol;
--   delete from perfiles where email = 'mail@delusuario.com';

-- 1. Lista de usuarios con permisos especiales, por mail. Quien no está en la lista ve todo, como siempre.
create table if not exists perfiles (
  email      text primary key check (email = lower(email)),
  rol        text not null check (rol in ('sin_precios')),
  creado_en  timestamptz not null default now()
);

alter table perfiles enable row level security;
drop policy if exists "cada uno ve su perfil" on perfiles;
create policy "cada uno ve su perfil" on perfiles for select to authenticated
  using (email = lower(coalesce(auth.jwt() ->> 'email', '')));
-- Nadie lo cambia desde la app: solo el administrador desde el SQL Editor.
revoke insert, update, delete on perfiles from anon, authenticated;

insert into perfiles (email, rol) values ('daysamantenimiento@gmail.com', 'sin_precios')
on conflict (email) do update set rol = excluded.rol;

-- true si el usuario con sesión iniciada no puede ver precios.
create or replace function es_sin_precios() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from perfiles
    where email = lower(coalesce(auth.jwt() ->> 'email', '')) and rol = 'sin_precios'
  )
$$;
revoke execute on function es_sin_precios() from public, anon;
grant execute on function es_sin_precios() to authenticated;

-- 2. Tablas con precios: los usuarios sin precios no las pueden leer ni tocar.
--    Es una regla "restrictiva": se suma a la que ya existe ("usuarios internos") y la achica.
do $$
declare t text;
begin
  foreach t in array array['cotizaciones', 'stock_articulos', 'servicios', 'presupuestos', 'presupuesto_items'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists "sin precios" on %I', t);
      execute format(
        'create policy "sin precios" on %I as restrictive for all to authenticated '
        'using (not (select es_sin_precios())) with check (not (select es_sin_precios()))', t);
    end if;
  end loop;
end $$;

-- 3. Para ellos, la app lee y carga por estas vistas, que son iguales a la tabla pero con los precios vacíos.
--    Las columnas de precio no se pueden escribir desde la vista. Sin sesión no devuelven nada.

-- Cotizaciones: para saber quién ya cotizó un PN, sin el precio. Solo lectura.
drop view if exists cotizaciones_sin_precio;
create view cotizaciones_sin_precio as
select id, busqueda_id, proveedor_id, fecha, pn, pn_normalizado, marca, descripcion, modelo_motor, cantidad,
       null::numeric as precio_unitario, null::text as moneda, null::text as incoterm, plazo_dias, condicion,
       tipo_precio, null::date as validez, null::text as notas, origen, creado_por, creado_en
from cotizaciones
where auth.uid() is not null;

-- Stock: se pueden dar de alta y editar artículos, sin costo ni precio de venta.
drop view if exists stock_articulos_sin_precio;
create view stock_articulos_sin_precio as
select id, pn, pn_normalizado, marca, descripcion, modelo_motor, condicion,
       null::numeric as costo_unitario, null::numeric as precio_venta, moneda, proveedor_id, notas, creado_en, actualizado_en
from stock_articulos
where auth.uid() is not null;

-- Servicios: se pueden cargar y editar, sin precio.
drop view if exists servicios_sin_precio;
create view servicios_sin_precio as
select id, prestador, proveedor_id, proveedor_nombre, categoria, descripcion, marca, modelo_motor, equipo, cliente,
       cliente_id, lugar, fecha, cantidad, unidad, null::numeric as precio, moneda, plazo_dias, estado, presupuesto_id,
       origen, notas, creado_por, creado_en
from servicios
where auth.uid() is not null;

-- Presupuestos: solo de qué proveedor es cada uno, para que no se pueda borrar un proveedor que tiene presupuestos.
drop view if exists presupuestos_proveedor;
create view presupuestos_proveedor as
select id, proveedor_id from presupuestos
where auth.uid() is not null;

revoke all on cotizaciones_sin_precio, stock_articulos_sin_precio, servicios_sin_precio, presupuestos_proveedor from anon, public;
grant select on cotizaciones_sin_precio, presupuestos_proveedor to authenticated;
grant select, insert, update, delete on stock_articulos_sin_precio, servicios_sin_precio to authenticated;
revoke insert, update, delete on cotizaciones_sin_precio, presupuestos_proveedor from authenticated;

-- 4. Al cargar un movimiento de stock se actualiza la fecha del artículo: se hace con permisos del sistema
--    para que funcione también con los usuarios sin precios (no lee ni cambia precios).
create or replace function aplicar_movimiento_stock() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Primero se actualiza: un insert con cantidad negativa choca con el check aunque la fila exista.
  update stock_existencias set cantidad = cantidad + new.cantidad, actualizado_en = now()
  where articulo_id = new.articulo_id and deposito_id = new.deposito_id;
  if not found then
    insert into stock_existencias (articulo_id, deposito_id, cantidad)
    values (new.articulo_id, new.deposito_id, new.cantidad)
    on conflict (articulo_id, deposito_id)
    do update set cantidad = stock_existencias.cantidad + excluded.cantidad, actualizado_en = now();
  end if;
  update stock_articulos set actualizado_en = now() where id = new.articulo_id;
  return new;
end $$;

-- 5. Archivos de presupuestos y PDFs enviados (listados y presupuestos emitidos, que llevan precios).
drop policy if exists "sin precios archivos" on storage.objects;
create policy "sin precios archivos" on storage.objects as restrictive for all to authenticated
  using (bucket_id not in ('presupuestos', 'listados') or not (select public.es_sin_precios()))
  with check (bucket_id not in ('presupuestos', 'listados') or not (select public.es_sin_precios()));

-- Que la API tome las vistas nuevas enseguida.
notify pgrst, 'reload schema';
