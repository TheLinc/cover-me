begin;
select plan(82);
delete from public.jobs;
delete from public.places;

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'alice@cover-me.test'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'bob@cover-me.test');
insert into public.job_searches (user_id, place, state, lat, lon, country, years) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Columbus, OH', 'OH', 39.96, -83.0, 'US', 4),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Columbus, OH', 'OH', 39.96, -83.0, 'US', 4);
insert into public.resumes (id, user_id, text_encrypted, selected) values
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'x', true), ('22222222-2222-4222-8222-222222222222', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'x', false);
insert into public.job_titles (user_id, title, resume_id, related, avoid) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'project coordinator', '11111111-1111-4111-8111-111111111111', '{program coordinator}', '{construction, clinical}');

create function pg_temp.job(id text, title text default 'Project Coordinator', company text default null, miles float8 default 10,
  country text default 'US', remote boolean default false, days float8 default 1, years int default null, pay int default null, states text[] default '{}', type text default null, source text default 'test')
returns void language sql as $$
  insert into public.jobs (id, source, title, company, url, apply_url, city, country, remote, states, lat, lon, posted_at, min_years, pay_min, pay_max, description, job_type)
  values (id, source, title, coalesce(company, 'Employer ' || id), 'https://jobs.test/' || id, 'https://jobs.test/' || id, 'Columbus, OH', country, remote, states,
    case when miles is not null then 39.96 + miles / 69.0 end, case when miles is not null then -83.0 end, now() - days * interval '1 day', years, pay, pay, 'Text', type)
$$;
create function pg_temp.mark(id text, kind text, who uuid default 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa') returns void language sql as $$
  insert into public.job_marks (user_id, job_id, kind, title, company, url) select who, j.id, mark.kind, j.title, j.company, j.url from public.jobs j where j.id = mark.id
$$;
create view pg_temp.list as select j.*, row_number() over () as spot from public.jobs_for('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 200) j;
create function pg_temp.shown(id text) returns boolean language sql as $$ select exists (select 1 from pg_temp.list l where l.id = shown.id and l.listed) $$;
create function pg_temp.spot(id text) returns bigint language sql as $$ select l.spot from pg_temp.list l where l.id = spot.id $$;
create function pg_temp.rule(id text) returns text language sql as $$ select l.rule from pg_temp.list l where l.id = rule.id $$;

select pg_temp.job('longer', title => 'Senior Project Coordinator, Facilities');
select ok(pg_temp.shown('longer'), 'finds the title inside a longer one');
select pg_temp.job('related', title => 'Program Coordinator');
select ok(pg_temp.shown('related'), 'finds a related title');
select pg_temp.job('other', title => 'Project Accountant');
select ok(not pg_temp.shown('other'), 'skips another title');
select pg_temp.job('avoided', title => 'Construction Project Coordinator', days => 0.1);
select pg_temp.job('front', title => 'Events Project Coordinator', days => 0.5);
select pg_temp.job('plain', days => 9);
select results_eq($$select id from pg_temp.list where id in ('avoided', 'front', 'plain')$$, $$values ('plain'), ('front'), ('avoided')$$,
  'plain titles come first, then ones with words in front, then a specialty that needs other skills');
insert into public.job_titles (user_id, title, resume_id) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'construction project coordinator', '22222222-2222-4222-8222-222222222222');
select is(pg_temp.spot('avoided'), 1::bigint, 'a specialty another of their titles asks for isn''t lowered');
delete from public.resumes where id = '22222222-2222-4222-8222-222222222222';
select is((select array_agg(title) from public.job_titles where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), '{project coordinator}', 'deleting a resume removes the titles it brought');
delete from public.jobs where id in ('avoided', 'front', 'plain');
update public.job_titles set removed = true;
select ok(not pg_temp.shown('related'), 'a removed title finds nothing');
update public.job_titles set removed = false;

select pg_temp.job('junior', title => 'Junior Project Coordinator');
select pg_temp.job('senior', title => 'Sr. Project Coordinator');
select is(pg_temp.rule('junior'), null, 'a junior job is fine at 4 years');
update public.job_searches set years = 5;
select is(pg_temp.rule('junior'), 'junior', 'and too low at 5');
select is((select id from pg_temp.list order by spot desc limit 1), 'junior', 'so it comes last');
update public.job_searches set years = 2;
select is(pg_temp.rule('senior'), 'senior', 'a senior job is too high at 2 years');
update public.job_searches set years = 3;
select is(pg_temp.rule('senior'), null, 'and fine at 3');
update public.job_searches set years = 4;
select pg_temp.job('six-years', years => 6);
select pg_temp.job('seven-years', years => 7);
select is(pg_temp.rule('six-years'), null, 'allows 2 years more than they have');
select is(pg_temp.rule('seven-years'), 'years', 'names 3 years more');
update public.job_searches set years = null;
select is(pg_temp.rule('seven-years'), null, 'allows any when we don''t know their years');
update public.job_searches set years = 4;

select pg_temp.job('far', miles => 45);
select ok(not pg_temp.shown('far'), 'skips a job 45 miles away');
update public.job_searches set miles = 60;
select ok(pg_temp.shown('far'), 'shows it at 60 miles');
select is((select miles from pg_temp.list where id = 'far'), 45, 'and says how far it is');
update public.job_searches set miles = 30;
select pg_temp.job('remote-us', miles => null, remote => true);
select pg_temp.job('remote-ca', miles => null, remote => true, country => 'CA');
select ok(pg_temp.shown('remote-us'), 'shows a remote job in the same country');
select ok(not pg_temp.shown('remote-ca'), 'skips a remote job in the other country');
select pg_temp.job('remote-ohio', miles => null, remote => true, states => '{IN,OH}');
select pg_temp.job('remote-texas', miles => null, remote => true, states => '{TX}');
select ok(pg_temp.shown('remote-ohio'), 'shows a remote job that names their state');
select ok(not pg_temp.shown('remote-texas'), 'skips a remote job that names only other states');
select pg_temp.job('across-the-border', country => 'CA');
select ok(not pg_temp.shown('across-the-border'), 'skips a nearby job in the other country');
update public.job_searches set remote = false;
select ok(not pg_temp.shown('remote-us'), 'skips remote jobs when the person turned them off');
update public.job_searches set remote = true;

select pg_temp.job('days-13', days => 13);
select pg_temp.job('days-15', days => 15);
select ok(pg_temp.shown('days-13') and not pg_temp.shown('days-15'), 'shows jobs for 14 days');
update public.job_searches set days = 1;
select pg_temp.job('hours-20', days => 0.8);
select is((select array_agg(id) from pg_temp.list), '{hours-20}', 'today is the last 24 hours');
update public.job_searches set days = 14;
select pg_temp.job('part', type => 'part_time');
select pg_temp.job('full', type => 'full_time');
update public.job_searches set job_types = '{part_time,contract}';
select ok(pg_temp.shown('part') and not pg_temp.shown('full') and pg_temp.shown('longer'), 'the type filter keeps jobs that don''t say');
update public.job_searches set job_types = '{}';
select pg_temp.job('pays-50', pay => 50000);
select pg_temp.job('pays-70', pay => 70000);
update public.job_searches set min_pay = 60000;
select ok(not pg_temp.shown('pays-50'), 'minimum pay leaves out a lower one');
select ok(pg_temp.shown('pays-70'), 'minimum pay keeps a higher one');
select ok(pg_temp.shown('longer'), 'minimum pay keeps a job that lists none');
update public.job_searches set min_pay = null;

select pg_temp.job('used', company => 'Harbor & Pine LLC');
select pg_temp.job('elsewhere', company => 'Pine Harbor');
insert into public.job_applications (user_id, title, company, url) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Project Coordinator', 'Harbor & Pine LLC', 'https://jobs.test/bob');
select ok(pg_temp.shown('used'), 'another account''s application hides nothing');
insert into public.job_applications (user_id, title, company, url) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Project  coordinator', 'Harbor & Pine, Inc.', 'https://www.linkedin.com/jobs/view/1');
select ok(not pg_temp.shown('used'), 'leaves out a job used on LinkedIn');
select ok(pg_temp.shown('elsewhere'), 'keeps the same title at another company');
select pg_temp.mark('used', 'saved');
select results_eq($$select listed, saved from pg_temp.list where id = 'used'$$, $$values (false, true)$$, 'a saved job stays saved while they work on it');
update public.job_applications set applied_at = now() where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
select is(pg_temp.spot('used'), null, 'and goes once they applied');

select pg_temp.job('hidden', company => 'Hidden Inc');
select pg_temp.mark('hidden', 'hidden');
select ok(not pg_temp.shown('hidden'), 'leaves out hidden jobs');
delete from public.jobs where id = 'hidden';
select pg_temp.job('hidden-again', company => 'Hidden, Inc.');
select ok(not pg_temp.shown('hidden-again'), 'and the same job posted again under a new ID');
select pg_temp.job('shut', company => 'Shut Inc');
select pg_temp.mark('shut', 'closed');
select pg_temp.job('shut-again', company => 'Shut Inc', days => 2);
select is((select array_agg(id) from pg_temp.list where company = 'Shut Inc'), '{shut-again}', 'a closed job goes, but the same job posted again stays');

select pg_temp.job('repeat-' || n, company => 'Repeats Inc', days => n) from generate_series(2, 4) n;
select is((select array_agg(id) from pg_temp.list where company = 'Repeats Inc'), '{repeat-2}', 'shows the newest of the same job in several places');
select pg_temp.mark('repeat-2', 'hidden');
select is((select count(*)::int from pg_temp.list where company = 'Repeats Inc'), 0, 'hiding it hides the others');

select pg_temp.job('read-' || k, company => 'Read ' || k, days => 12) from unnest('{yes,no,fake}'::text[]) k;
update public.job_searches set read_key = 'now';
insert into public.job_reads (user_id, job_id, read_key, fit, resume_id, reason) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'read-yes', 'now', 'yes', '11111111-1111-4111-8111-111111111111', 'You have done this work.'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'read-no', 'now', 'no', '11111111-1111-4111-8111-111111111111', 'Asks for a license.'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'read-fake', 'now', 'not_open', null, '');
select is(pg_temp.spot('read-yes'), 1::bigint, 'a good fit comes first');
select results_eq($$select fit, reason from pg_temp.list where id = 'read-no'$$, $$values ('no', 'Asks for a license.')$$, 'a job that doesn''t fit stays, with the reason');
select ok(not pg_temp.shown('read-fake'), 'a posting that isn''t an open job goes');
select is((select count(*)::int from public.jobs_for('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 200) where fit is not null), 0, 'answers are for one person');
update public.job_searches set read_key = 'new resume';
select results_eq($$select id, fit from pg_temp.list where id in ('read-fake', 'read-no') order by id$$, $$values ('read-fake', null::text), ('read-no', null)$$, 'answers for older resumes don''t count');
select throws_ok($$insert into public.job_reads (user_id, job_id, read_key, fit) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'x', 'now', 'maybe')$$, '23514', null, 'a fit is one of the known ones');

select pg_temp.mark('read-no', 'saved');
select pg_temp.mark('days-15', 'saved');
select pg_temp.mark('days-15', 'saved', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
select pg_temp.mark('longer', 'opened');
select results_eq($$select id, listed from pg_temp.list where saved order by id$$, $$values ('days-15', false), ('read-no', true)$$, 'saved jobs stay past 14 days');
select results_eq($$select opened, saved from pg_temp.list where id = 'longer'$$, $$values (true, false)$$, 'says which ones they opened');
update public.job_titles set title = 'nurse', related = '{}';
select is((select array_agg(id order by id) from pg_temp.list), '{days-15,read-no}', 'and when the search changes');
delete from public.jobs where id = 'days-15';
select pg_temp.mark('read-no', 'closed');
insert into public.job_marks (user_id, job_id, kind, title, company) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'days-15', 'closed', 'Project Coordinator', 'Employer days-15');
select results_eq($$select title, company, closed, posted_at is null from pg_temp.list where id = 'days-15'$$, $$values ('Project Coordinator', 'Employer days-15', true, true)$$, 'a closed one keeps its name');
update public.job_marks set created_at = now() - interval '8 days' where kind = 'closed' and job_id = 'days-15';
select is((select array_agg(id) from pg_temp.list), '{read-no}', 'and goes after 7 days');
select is((select count(*)::int from public.jobs_for('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 200) where saved), 1, 'one person''s saved jobs are not another''s');
update public.job_titles set title = 'project coordinator', related = '{program coordinator}';

select pg_temp.job('today', days => 0);
select is(pg_temp.spot('today'), 1::bigint, 'newest first');
select is((select count(*)::int from public.jobs_for('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 2) where listed), 2, 'returns at most the number asked for');
delete from public.job_titles;
select is((select count(*)::int from pg_temp.list where listed), 0, 'no titles, no jobs');
select is(public.employer_key('Harbor & Pine Co., Ltd.'), 'harborpine', 'employer_key drops endings and punctuation');
select is(public.employer_key('Company'), 'company', 'employer_key keeps a name that is only an ending');

insert into public.job_runs (user_id, job_id, kind, state) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'today', 'resume', 'running');
select lives_ok($$insert into public.job_runs (user_id, job_id, kind, state) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'today', 'letter', 'running')$$,
  'a resume and a letter can run at once');
select throws_ok($$insert into public.job_runs (user_id, job_id, kind, state) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'today', 'resume', 'running')$$,
  '23505', null, 'the same document can''t run twice at once');

delete from public.jobs;
delete from public.job_marks;
select pg_temp.job('kept-' || n) from generate_series(1, 100) n;
update public.jobs set added_at = '2026-01-01';
select pg_temp.job('elsewhere-1', source => 'down'), pg_temp.job('elsewhere-old', source => 'down', days => 31), pg_temp.job('blocked', company => 'Blocked Co', source => 'down');
insert into job_import.jobs select * from public.jobs where id in (select 'kept-' || n from generate_series(1, 69) n);
insert into job_import.jobs select * from job_import.jobs where id in ('kept-1', 'kept-2');
select throws_ok($$select public.merge_jobs('{test}')$$, 'P0001', 'too few jobs: 69 of 100', 'refuses a small import');
select is((select count(*)::int from public.jobs), 103, 'and changes nothing');
select ok((select 'statement_timeout=30min' = any(rolconfig) from pg_roles where rolname = 'jobs_importer'), 'the import can run past the 2 minutes other roles get');

update public.jobs set posted_at = now() - interval '31 days' where id = 'kept-90';
select pg_temp.mark(id, 'saved') from unnest('{kept-1,kept-90,kept-91,elsewhere-old,blocked}'::text[]) id;
select pg_temp.mark('kept-1', 'closed');
insert into public.job_marks (user_id, job_id, kind) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'new-1', 'closed');
insert into public.blocked_employers values (public.employer_key('Blocked')), (public.employer_key('Employer kept-80'));
truncate job_import.jobs;
insert into job_import.jobs select * from public.jobs where id in (select 'kept-' || n from generate_series(1, 80) n);
insert into job_import.jobs select (jsonb_populate_record(j, jsonb_build_object('id', 'new-' || n, 'added_at', now()))).* from public.jobs j, generate_series(1, 10) n where j.id = 'kept-1';
update job_import.jobs set description = 'Rewritten', pay_max = 90000, job_type = 'contract', website = 'harborpine.test', added_at = now() where id = 'kept-2';
update job_import.jobs set added_at = now() where id = 'kept-3';
insert into job_import.jobs select * from job_import.jobs where id = 'kept-2';
insert into job_import.places values ('columbus', 'Columbus', 'OH', 'US', 39.96, -83.0, 900000);
create temp table before as select id, ctid::text as version from public.jobs;
select is(public.merge_jobs('{test}'), 92, 'merges a good import');
select is((select count(*)::int from public.job_reads), 0, 'and forgets answers about closed jobs');
select results_eq(
  $$select count(*) filter (where id like 'kept-%')::int, count(*) filter (where id like 'new-%')::int, (select count(*)::int from job_import.jobs), (select count(*)::int from public.places) from public.jobs$$,
  $$values (80, 10, 0, 1)$$, 'new ones in, closed ones out, the import tables empty and places loaded');
select is((select array_agg(id order by id) from public.jobs where source = 'down'), '{elsewhere-1,elsewhere-old}', 'a source that didn''t load keeps its jobs');
select ok(exists (select 1 from public.jobs where id = 'kept-90'), 'a saved job too old for the import stays');
select is((select array_agg(job_id order by job_id) from public.job_marks where kind = 'closed'), '{kept-1,kept-91}', 'a saved job the source dropped is closed, and one it lists again isn''t');
select ok(not exists (select 1 from public.jobs where id in ('kept-80', 'blocked')), 'a blocked employer''s jobs go, saved or not');
select results_eq($$select j.id, j.added_at = '2026-01-01', j.ctid::text = b.version from public.jobs j join before b using (id) where j.id in ('kept-2', 'kept-3') order by j.id$$, $$values ('kept-2', true, false), ('kept-3', true, true)$$, 'keeps when a job was first seen, and leaves unchanged rows alone');

select results_eq($$select description, pay_max, job_type, website from public.jobs where id = 'kept-2'$$, $$values ('Rewritten', 90000::bigint, 'contract', 'harborpine.test')$$, 'a posting the employer changed is updated');
select throws_ok($$update public.jobs set url = 'javascript:alert(1)' where id = 'kept-1'$$, '23514', null, 'a posting links only to a web page');
select throws_ok($$update public.jobs set apply_url = 'javascript:alert(1)' where id = 'kept-1'$$, '23514', null, 'and so does its apply button');

delete from public.job_runs;
insert into public.job_runs (id, user_id, job_id, kind, state, created_at) values
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'new', 'resume', 'running', now()),
  ('22222222-2222-4222-8222-222222222222', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'stuck', 'resume', 'running', now() - interval '1 day'),
  ('33333333-3333-4333-8333-333333333333', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'stuck', 'resume', 'running', now() - interval '1 day');
insert into public.rate_limits (user_id, date, count) select u::uuid, d, 3
  from unnest('{aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa,bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb}'::text[]) u, unnest(array[(now() at time zone 'utc')::date, (now() at time zone 'utc')::date - 1]) d;
create function pg_temp.used(who text, days_ago int) returns int language sql as $$
  select count from public.rate_limits where user_id::text like who || '%' and date = (now() at time zone 'utc')::date - days_ago
$$;
create function pg_temp.states() returns text language sql as $$ select string_agg(state, ' ' order by id) from public.job_runs $$;
select public.fail_job_runs('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
select is(pg_temp.states(), 'running failed running', 'fails only this person''s stuck documents');
select results_eq($$select pg_temp.used('a', 0), pg_temp.used('a', 1), pg_temp.used('b', 1)$$, $$values (3, 2, 3)$$, 'and gives back the use on the day it was taken');
select public.fail_job_runs('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '11111111-1111-4111-8111-111111111111');
select is(pg_temp.states(), 'running failed running', 'one person can''t fail another''s document');
select public.fail_job_runs('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111') from generate_series(1, 2);
select results_eq($$select pg_temp.states(), pg_temp.used('a', 0)$$, $$values ('failed failed running', 2)$$, 'a named one fails at once, and is given back once');
insert into public.job_marks (user_id, job_id, kind, created_at) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'gone', 'opened', now() - interval '31 days'), ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'gone', 'hidden', now() - interval '31 days'), ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'kept-2', 'opened', now() - interval '31 days');
update public.job_marks set created_at = now() - interval '8 days' where kind = 'closed' and job_id = 'kept-91';
update public.users set tier = 'hosted_pro' where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
insert into public.tailored_resumes (user_id, resume_json_encrypted, expires_at) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'no date', null), ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'later', now() + interval '1 day'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'past', now() - interval '1 day'), ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'past on Pro', now() - interval '1 day');
insert into public.cover_letters (user_id, letter_encrypted, expires_at) select user_id, resume_json_encrypted, expires_at from public.tailored_resumes;
select public.expire_job_copies();
select results_eq($$select r.resume_json_encrypted, l.letter_encrypted, r.expires_at is null and l.expires_at is null from public.tailored_resumes r full join public.cover_letters l on l.letter_encrypted = r.resume_json_encrypted order by 1$$,
  $$values ('later', 'later', false), ('no date', 'no date', true), ('past on Pro', 'past on Pro', true)$$, 'the nightly cleanup deletes only documents past their date, and Pro keeps them');
select results_eq($$select job_id, kind from public.job_marks where job_id in ('blocked', 'gone', 'kept-1', 'kept-2', 'kept-91') order by 1, 2$$,
  $$values ('blocked', 'closed'), ('blocked', 'saved'), ('gone', 'hidden'), ('kept-1', 'closed'), ('kept-1', 'saved'), ('kept-2', 'opened'), ('kept-91', 'closed')$$, 'forgets old marks, but not a job they turned down, and closes a saved job that is gone');
select results_eq($$select pg_temp.states(), pg_temp.used('b', 1)$$, $$values ('failed failed failed', 2)$$, 'the nightly cleanup gives back everyone''s');

select is_empty(
  $$select r.role, t.name from unnest(array['anon', 'authenticated']) r(role),
      unnest(array['public.jobs', 'public.places', 'public.job_searches', 'public.job_marks', 'public.job_runs', 'public.job_reads', 'public.job_titles', 'public.blocked_employers', 'job_import.jobs', 'job_import.places']) t(name)
    where has_table_privilege(r.role, t.name, 'select, insert, update, delete, truncate')
    union all
    select r.role, f.name from unnest(array['anon', 'authenticated']) r(role),
      unnest(array['public.jobs_for(uuid, int)', 'public.employer_key(text)', 'public.merge_jobs(text[])', 'public.fail_job_runs(uuid, uuid)', 'public.expire_job_copies()']) f(name) where has_function_privilege(r.role, f.name, 'execute')$$,
  'clients can''t read or run any of it');
select is_empty(
  $$select c.oid::regclass from pg_class c where c.relkind in ('r', 'v') and c.relnamespace in ('public'::regnamespace, 'auth'::regnamespace)
    and has_table_privilege('jobs_importer', c.oid, 'select, insert, update, delete, truncate')$$,
  'the importer can''t touch any table outside the import');

select * from finish();
rollback;
