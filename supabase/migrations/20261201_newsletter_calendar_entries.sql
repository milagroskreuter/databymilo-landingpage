-- Cosas que Milo carga a mano en el calendario de envíos: eventos, publicaciones
-- de otras redes, lanzamientos, colaboraciones y recordatorios. Los campos de
-- cada categoría van en "fields" (ver lib/calendar-entries.js).
create table if not exists public.newsletter_calendar_entries (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('evento', 'redes', 'lanzamiento', 'colaboracion', 'otro')),
  day date not null,
  time text check (time is null or time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'), -- "HH:MM" Argentina; null = todo el día
  fields jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists newsletter_calendar_entries_day_idx on public.newsletter_calendar_entries (day);
alter table public.newsletter_calendar_entries enable row level security;
-- Sin políticas: solo se lee y escribe desde el server con la service role.
