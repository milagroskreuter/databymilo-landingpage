-- Qué se toca en la bio (/links): una fila por visita y por click en cada sección.
-- Sirve para ver en el admin qué parte de la bio funciona y cuál no.
create table if not exists public.mk_links_bio_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  section text not null,      -- vista | suscripcion | nota | mas-leido | empezar | recurso-gratis | guia-paga | ...
  item text,                  -- detalle: slug del recurso, opción elegida, red social…
  network text,               -- red de origen (?from= o referer)
  device text,                -- mobile | tablet | desktop | bot
  is_bot boolean not null default false,
  visitor_hash text           -- anónimo, cambia cada día
);
create index if not exists mk_links_bio_events_time_idx on public.mk_links_bio_events (created_at desc);
alter table public.mk_links_bio_events enable row level security;
