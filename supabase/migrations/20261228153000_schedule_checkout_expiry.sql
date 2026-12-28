create extension if not exists pg_cron;
select cron.schedule(
  'jam-expire-stale-checkouts',
  '*/5 * * * *',
  'select public.expire_stale_checkouts();'
);