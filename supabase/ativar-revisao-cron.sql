-- Run ONLY after applying the queue migration, deploying process-review, and setting the Vault secrets.
-- Create these two secrets in Supabase Vault (Dashboard); no secrets belong in Git:
-- review_project_url: https://<project-ref>.supabase.co (without a trailing slash)
-- review_worker_secret: the same random secret configured as REVIEW_WORKER_SECRET in the Edge Function
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

do $$
begin
  if not exists(select 1 from vault.decrypted_secrets where name='review_project_url' and decrypted_secret like 'https://%') or
     not exists(select 1 from vault.decrypted_secrets where name='review_worker_secret' and length(decrypted_secret)>=32) then
    raise exception 'Configure review_project_url e review_worker_secret no Vault antes de agendar.';
  end if;
end $$;

-- Scheduling a named job updates that job instead of eagerly adding a duplicate.
select cron.schedule(
  'estudos-review-worker',
  '* * * * *',
  $job$
    select net.http_post(
      url := rtrim((select decrypted_secret from vault.decrypted_secrets where name='review_project_url' limit 1),'/') || '/functions/v1/process-review',
      headers := jsonb_build_object('Content-Type','application/json','x-review-worker-secret',(select decrypted_secret from vault.decrypted_secrets where name='review_worker_secret' limit 1)),
      body := '{}'::jsonb,
      timeout_milliseconds := 90000
    )
  $job$
);
-- Para pausar sem apagar dados:
-- select cron.unschedule('estudos-review-worker');
