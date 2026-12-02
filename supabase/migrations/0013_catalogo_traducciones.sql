-- Traducción al español de las descripciones y títulos de los catálogos de fábrica.
-- Cada texto en inglés se traduce una sola vez con IA y queda guardado acá; las próximas veces se lee de la tabla.
-- Se ejecuta una vez en Supabase: SQL Editor > New query > pegar este archivo > Run. Se puede correr de nuevo sin problema.

create table if not exists catalogo_traducciones (
  texto      text primary key,               -- tal como figura en el manual, ej. "PUMP ASM .. Scavenging and fuel oil"
  es         text not null,                  -- ej. "Bomba (conjunto) .. de barrido y combustible"
  creado_en  timestamptz not null default now()
);

alter table catalogo_traducciones enable row level security;
drop policy if exists "usuarios internos" on catalogo_traducciones;
create policy "usuarios internos" on catalogo_traducciones for all to authenticated using (true) with check (true);
