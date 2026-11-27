-- El plan Hobby de Vercel solo permite crons diarios, así que el aviso de
-- Edición Corpo salía recién a las 9:00 del día siguiente a la nota. Supabase
-- llama a /api/cron/corpo-notify cada hora (al minuto 1) con un token propio.
create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists public.cron_tokens (
  name text primary key,
  token text not null,
  created_at timestamptz not null default now()
);
alter table public.cron_tokens enable row level security;
-- Sin políticas: solo la service role (server) y el propio Postgres lo leen.

insert into public.cron_tokens (name, token)
values ('corpo-notify', encode(gen_random_bytes(24), 'hex'))
on conflict (name) do nothing;

select cron.schedule(
  'corpo-notify-hourly',
  '1 * * * *',
  $$
  select net.http_get(
    url := 'https://databymilo.me/api/cron/corpo-notify',
    headers := jsonb_build_object('x-cron-token', (select token from public.cron_tokens where name = 'corpo-notify')),
    timeout_milliseconds := 60000
  );
  $$
);
