-- A job_applications row used to mean something was generated for it. People can
-- now add a job by hand (#661), so activated reads the letters and resumes instead.
-- A free account's generations are in rate_limits.
create or replace view public.funnel_weekly
with (security_invoker = true) as
select
  date_trunc('week', u.created_at)::date as week,
  count(*) as signups,
  count(*) filter (
    where exists (select 1 from public.rate_limits r where r.user_id = u.id and r.count > 0)
       or exists (select 1 from public.cover_letters l where l.user_id = u.id)
       or exists (select 1 from public.tailored_resumes t where t.user_id = u.id)
  ) as activated,
  count(*) filter (where u.tier = 'hosted_pro') as pro_now
from public.users u
group by 1
order by 1 desc;
