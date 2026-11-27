-- Días en los que Milo decide NO mandar un envío fijo (la carta del domingo o
-- la Edición Corpo de los martes). El calendario de envíos los usa para no
-- marcar esos días como "falta".
create table if not exists public.newsletter_skip_days (
  day date not null,
  list text not null check (list in ('carta', 'corpo')),
  created_at timestamptz not null default now(),
  primary key (day, list)
);
alter table public.newsletter_skip_days enable row level security;
-- Sin políticas: solo se lee y escribe desde el server con la service role.
