-- Métricas de Instagram, Threads y YouTube dos veces por día. El plan Hobby de
-- Vercel solo permite un cron diario, así que Supabase llama a
-- /api/cron/marketing-metrics a las 9:00 y 21:00 de Argentina (12 y 00 UTC)
-- con un token propio. El cron de Vercel (vercel.json) queda de respaldo.
create extension if not exists pg_cron;
create extension if not exists pg_net;

insert into public.cron_tokens (name, token)
values ('marketing-metrics', encode(gen_random_bytes(24), 'hex'))
on conflict (name) do nothing;

select cron.schedule(
  'marketing-metrics-twice-daily',
  '0 0,12 * * *',
  $$
  select net.http_get(
    url := 'https://databymilo.me/api/cron/marketing-metrics',
    headers := jsonb_build_object('x-cron-token', (select token from public.cron_tokens where name = 'marketing-metrics')),
    timeout_milliseconds := 60000
  );
  $$
);
