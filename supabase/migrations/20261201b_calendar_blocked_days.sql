-- Días bloqueados en el calendario: ese día Milo no publica en ningún lado ni
-- manda nada (vacaciones, descanso, viaje…). No se marcan como "falta" y el
-- calendario avisa si hay algo programado igual.
create table if not exists public.calendar_blocked_days (
  day date primary key,
  reason text check (reason is null or char_length(reason) <= 200),
  created_at timestamptz not null default now()
);
alter table public.calendar_blocked_days enable row level security;
-- Sin políticas: solo se lee y escribe desde el server con la service role.
