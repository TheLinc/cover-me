-- The next-day reminder runs from the database at 15:00 UTC, mid-morning in
-- North America, because GitHub started the old workflow hours late (#610).
-- The job's command holds no secret: nudge_url (the nudge function's address)
-- and nudge_secret (its NUDGE_SECRET) are in Supabase Vault. Without nudge_url
-- the run fails in cron.job_run_details. A missing or wrong nudge_secret shows
-- only as a 401 in net._http_response.
create extension if not exists pg_net with schema extensions;

select cron.schedule(
  'signup-reminder',
  '0 15 * * *',
  $$select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'nudge_url'),
    headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'nudge_secret')),
    timeout_milliseconds := 150000
  )$$
);

-- As in 027, with 10 hours in place of 24, so anyone who signed up before
-- midnight Eastern hears the next morning. CREATE OR REPLACE keeps 024's grants.
create or replace function public.nudge_candidates()
returns table (user_id uuid, email text, has_resume boolean)
language sql stable security definer set search_path = '' as $$
  select u.id, a.email, exists (select 1 from public.resumes r where r.user_id = u.id)
  from public.users u join auth.users a on a.id = u.id
  where u.tier = 'hosted_free'
    and u.created_at <= now() - interval '10 hours'
    and u.created_at >= now() - interval '7 days'
    and u.nudge_sent_at is null
    and u.extension_removed_at is null
    and a.email is not null
    and not exists (select 1 from public.rate_limits l where l.user_id = u.id)
    and public.can_email(u.id, 'onboarding')
  order by u.created_at
  limit 100
$$;
