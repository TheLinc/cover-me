-- Funnel view: counts only, never readable by clients.
-- Run: pnpm db:test   (from backend/)
begin;
select plan(3);

create temp table funnel_before as
  select coalesce(sum(signups), 0)::int as s, coalesce(sum(activated), 0)::int as a from public.funnel_weekly;

insert into auth.users (id, email) values
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'carol@cover-me.test'),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'dan@cover-me.test'),
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'eve@cover-me.test');
insert into public.rate_limits (user_id, date, count) values
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', current_date, 2);
insert into public.job_applications (id, user_id, title) values
  ('dddddddd-0000-4000-8000-000000000001', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'Added by hand'),
  ('eeeeeeee-0000-4000-8000-000000000001', 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'Generated on Pro');
insert into public.cover_letters (user_id, job_application_id, letter_encrypted) values
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'eeeeeeee-0000-4000-8000-000000000001', 'x');

select ok(not has_table_privilege('anon', 'public.funnel_weekly', 'select'), 'anon cannot read the funnel');
select ok(not has_table_privilege('authenticated', 'public.funnel_weekly', 'select'), 'signed-in users cannot read the funnel');
select results_eq(
  $$ select (sum(signups) - (select s from funnel_before))::int, (sum(activated) - (select a from funnel_before))::int
     from public.funnel_weekly $$,
  $$ values (3, 2) $$,
  'three new signups, and the one who only added a job by hand is not activated'
);

select * from finish();
rollback;
