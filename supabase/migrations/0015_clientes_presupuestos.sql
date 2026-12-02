-- Clientes para "Emitir presupuesto": al elegir el cliente en el desplegable se completan solos los datos que antes
-- se escribían a mano (At., plazo de pago, lugar de entrega y contacto para mandarlo por WhatsApp o mail).
-- Se ejecuta una vez en Supabase: SQL Editor > New query > pegar este archivo > Run. Se puede correr de nuevo sin problema.
-- Sirve tanto si la tabla clientes ya se creó (0009_clientes.sql, PR #19) como si no: la crea con las mismas columnas.

create table if not exists clientes (
  id              text primary key,                -- C0001, C0002... (lo pone la base si se deja vacío)
  empresa         text not null,
  razon_social    text,
  ruc             text,                            -- RUC / CUIT / CNPJ
  pais            text,
  ciudad          text,
  tipo            text,                            -- Naviera, Astillero, Minera, Agroindustria, Industria...
  moneda          text not null default 'USD',
  condicion_pago  text,                            -- plazo de pago del presupuesto: "30 días", "45 días de fecha factura"
  margen_pct      numeric check (margen_pct is null or margen_pct > -100),
  dominios        text,
  notas           text,
  origen          text,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now()
);

-- Datos que se cargan en cada presupuesto.
alter table clientes add column if not exists atencion      text;  -- "At. Sr. ..." o la embarcación
alter table clientes add column if not exists lugar_entrega text;  -- "Depósito Complejo Barrail"
alter table clientes add column if not exists contacto      text;  -- a quién se le manda el presupuesto
alter table clientes add column if not exists telefono      text;  -- WhatsApp, formato internacional +595981123456
alter table clientes add column if not exists email         text;

-- Código del cliente: si se carga sin id, toma el siguiente libre (C0030 después de C0029), aunque después
-- se cargue la lista inicial de clientes con sus códigos fijos.
create or replace function clientes_siguiente_id() returns trigger language plpgsql as $$
begin
  if new.id is null or btrim(new.id) = '' then
    perform pg_advisory_xact_lock(hashtext('clientes_id'));
    select 'C' || lpad((coalesce(max(substring(id from 2)::int), 0) + 1)::text, 4, '0')
      into new.id from clientes where id ~ '^C[0-9]+$';
  end if;
  new.actualizado_en := now();
  return new;
end $$;

drop trigger if exists clientes_siguiente_id on clientes;
create trigger clientes_siguiente_id before insert or update on clientes for each row execute function clientes_siguiente_id();

create index if not exists clientes_empresa_lower_idx on clientes (lower(empresa));

-- Igual que el resto: con sesión iniciada se ve y edita todo; sin sesión, nada.
-- Los usuarios "sin precios" (0014) no entran a Presupuestos, así que tampoco ven esta pantalla.
alter table clientes enable row level security;
drop policy if exists "usuarios internos" on clientes;
create policy "usuarios internos" on clientes for all to authenticated using (true) with check (true);

-- Presupuestos y servicios guardan cliente_id: se atan a la ficha del cliente.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'presupuestos_cliente_fk') then
    alter table presupuestos add constraint presupuestos_cliente_fk foreign key (cliente_id) references clientes (id) on delete set null;
  end if;
  if to_regclass('public.servicios') is not null
     and not exists (select 1 from pg_constraint where conname = 'servicios_cliente_fk') then
    alter table servicios add constraint servicios_cliente_fk foreign key (cliente_id) references clientes (id) on delete set null;
  end if;
end $$;

-- Para ordenar los presupuestos del más nuevo al más viejo.
create index if not exists presupuestos_fecha_idx on presupuestos (fecha desc nulls last, id desc);

notify pgrst, 'reload schema';
