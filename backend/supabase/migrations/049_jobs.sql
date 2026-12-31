set local lock_timeout = '5s';

create table public.jobs (
  id           text        primary key,
  source       text        not null,
  title        text        not null,
  company      text        not null,
  url          text        not null check (url ~* '^https?://'),
  apply_url    text        not null check (apply_url ~* '^https?://'),
  city         text,
  country      text        not null,
  remote       boolean     not null,
  states       text[]      not null default '{}',
  lat          float8,
  lon          float8,
  posted_at    timestamptz not null,
  min_years    int,
  pay_min      bigint,
  pay_max      bigint,
  pay_currency text,
  description  text        not null,
  website      text,
  job_type     text        check (job_type in ('full_time', 'part_time', 'contract', 'temporary')),
  added_at     timestamptz not null default now()
);
create index jobs_title on public.jobs using gin (to_tsvector('simple', title));

create table public.places (
  city    text   not null,
  name    text   not null,
  state   text   not null,
  country text   not null,
  lat     float8 not null,
  lon     float8 not null,
  pop     bigint not null,
  primary key (country, state, city)
);

create table public.blocked_employers (key text primary key);

create table public.job_searches (
  user_id    uuid        primary key references public.users(id) on delete cascade,
  place      text        not null,
  state      text        not null,
  lat        float8      not null,
  lon        float8      not null,
  country    text        not null,
  remote     boolean     not null default true,
  miles      int         not null default 30,
  min_pay    int,
  days       int         not null default 14 check (days between 1 and 14),
  job_types  text[]      not null default '{}',
  years      int,
  read_key   text        not null default '',
  resumes    uuid[]      not null default '{}',
  seen_at    timestamptz,
  new_since  timestamptz,
  updated_at timestamptz not null default now()
);

create table public.job_titles (
  user_id    uuid        not null references public.job_searches(user_id) on delete cascade,
  title      text        not null,
  resume_id  uuid        references public.resumes(id) on delete cascade,
  removed    boolean     not null default false,
  related    text[]      not null default '{}',
  avoid      text[]      not null default '{}',
  created_at timestamptz not null default clock_timestamp(),
  primary key (user_id, title)
);
create index job_titles_resume on public.job_titles (resume_id);

create table public.job_marks (
  user_id    uuid        not null references public.users(id) on delete cascade,
  job_id     text        not null,
  kind       text        not null check (kind in ('hidden', 'saved', 'closed', 'opened')),
  title      text        not null default '',
  company    text        not null default '',
  url        text        not null default '',
  created_at timestamptz not null default now(),
  primary key (user_id, job_id, kind)
);
create index job_marks_job on public.job_marks (job_id) where kind in ('saved', 'closed');

create table public.job_reads (
  user_id    uuid        not null references public.users(id) on delete cascade,
  job_id     text        not null,
  read_key   text        not null,
  fit        text        not null check (fit in ('yes', 'no', 'not_open')),
  resume_id  uuid,
  also       uuid[]      not null default '{}',
  reason     text        not null default '',
  created_at timestamptz not null default now(),
  primary key (user_id, job_id, read_key)
);
create index job_reads_job on public.job_reads (job_id);

create table public.job_runs (
  id             uuid        primary key default gen_random_uuid(),
  user_id        uuid        not null references public.users(id) on delete cascade,
  job_id         text        not null,
  kind           text        not null check (kind in ('resume', 'letter')),
  state          text        not null check (state in ('running', 'done', 'failed')),
  resume_id      uuid,
  application_id uuid        references public.job_applications(id) on delete set null,
  created_at     timestamptz not null default now()
);
create unique index job_runs_one_running on public.job_runs (user_id, job_id, kind) where state = 'running';
create index job_runs_user on public.job_runs (user_id, created_at desc);
create index job_runs_application on public.job_runs (application_id);

alter table public.job_applications add column if not exists applied_at timestamptz;
alter table public.tailored_resumes add column expires_at timestamptz;
alter table public.cover_letters add column expires_at timestamptz;
create index tailored_resumes_expires_at on public.tailored_resumes (expires_at) where expires_at is not null;
create index cover_letters_expires_at on public.cover_letters (expires_at) where expires_at is not null;

do $$
declare t text;
begin
  foreach t in array array['jobs', 'places', 'blocked_employers', 'job_searches', 'job_titles', 'job_marks', 'job_reads', 'job_runs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;

create function public.employer_key(name text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select replace(regexp_replace(
    btrim(regexp_replace(lower(name), '[^[:alnum:]]+', ' ', 'g')),
    '( (inc|llc|ltd|limited|corp|corporation|co|company))+$', ''), ' ', '')
$$;

create function public.title_key(title text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select regexp_replace(lower(title), '[^[:alnum:]]+', '', 'g')
$$;

create function public.any_phrase(phrases text[]) returns tsquery
language sql immutable parallel safe set search_path = '' as $$
  select string_agg(phraseto_tsquery('simple', p)::text, ' | ')::tsquery from unnest(phrases) p where numnode(phraseto_tsquery('simple', p)) > 0
$$;

create function public.starts_with_title(title text, phrases text[]) returns boolean
language sql immutable parallel safe set search_path = '' as $$
  select exists (select 1 from unnest(phrases) p where public.title_key(p) <> '' and starts_with(
    public.title_key(regexp_replace(lower(title), '^((senior|sr|lead|staff|junior|jr|remote|part[ -]time|full[ -]time|contract|temporary)\M[^[:alnum:]]*)+', '')), public.title_key(p)))
$$;

create function public.miles_between(lat1 float8, lon1 float8, lat2 float8, lon2 float8) returns float8
language sql immutable parallel safe set search_path = '' as $$
  select 3959 * 2 * asin(least(1, sqrt(sin(radians(lat2 - lat1) / 2) ^ 2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(radians(lon2 - lon1) / 2) ^ 2)))
$$;

create function public.jobs_for(p_user uuid, p_limit int) returns table (
  id text, title text, company text, url text, apply_url text, website text, city text, remote boolean, miles int, job_type text,
  posted_at timestamptz, added_at timestamptz, min_years int, pay_min bigint, pay_max bigint, pay_currency text, description text,
  listed boolean, saved boolean, closed boolean, opened boolean, rule text, fit text, resume_id uuid, also uuid[], reason text)
language sql stable security definer set search_path = '' as $$
  with titles as (
    select t.title || t.related as names, public.any_phrase(t.title || t.related) as words, public.any_phrase(t.avoid) as avoided
    from public.job_titles t where t.user_id = p_user and not t.removed
  ), search as (
    select s.*, (select public.any_phrase(array_agg(n)) from titles t, unnest(t.names) n) as words from public.job_searches s where s.user_id = p_user
  ), used as (
    select public.employer_key(a.company) as company, public.title_key(a.title) as title, bool_or(a.applied_at is not null) as applied
    from public.job_applications a where a.user_id = p_user and a.company <> '' and a.title <> ''
    group by 1, 2
  ), marks as (
    select m.job_id, max(m.title) as title, max(m.company) as company, max(m.url) as url, bool_or(m.kind = 'saved') as saved, bool_or(m.kind = 'opened') as opened,
      bool_or(m.kind = 'hidden') as hidden, bool_or(m.kind = 'closed') as closed, min(m.created_at) filter (where m.kind = 'closed') as closed_at
    from public.job_marks m where m.user_id = p_user group by m.job_id
  ), hidden as (
    select distinct public.employer_key(m.company) as company, public.title_key(m.title) as title from marks m where m.hidden
  ), found as (
    select j.id, j.posted_at, t.is_plain, t.is_usual, public.employer_key(j.company) as company_key, public.title_key(j.title) as title_key,
      case when j.min_years > s.years + 2 then 'years'
        when s.years >= 5 and j.title ~* '\m(junior|jr|entry[ -]level|trainee|intern)\M' then 'junior'
        when s.years <= 2 and j.title ~* '\m(senior|sr|principal)\M' then 'senior' end as rule
    from search s
    join public.jobs j on to_tsvector('simple', j.title) @@ s.words
    cross join lateral (
      select bool_or(public.starts_with_title(j.title, t.names)) as is_plain, bool_or(t.avoided is null or not to_tsvector('simple', j.title) @@ t.avoided) as is_usual
      from titles t where to_tsvector('simple', j.title) @@ t.words
    ) t
    where j.country = s.country
      and j.posted_at > now() - s.days * interval '1 day'
      and (s.job_types = '{}' or j.job_type is null or j.job_type = any(s.job_types))
      and (s.min_pay is null or coalesce(j.pay_max, j.pay_min) is null or coalesce(j.pay_max, j.pay_min) >= s.min_pay)
      and ((j.remote and s.remote and (j.states = '{}' or s.state = any(j.states))) or public.miles_between(s.lat, s.lon, j.lat, j.lon) <= s.miles)
  ), openings as (
    select distinct on (f.company_key, f.title_key) f.*, r.fit
    from found f
    left join public.job_reads r on r.user_id = p_user and r.job_id = f.id and r.read_key = (select read_key from search)
    where r.fit is distinct from 'not_open'
      and not exists (select 1 from used u where u.company = f.company_key and u.title = f.title_key)
      and not exists (select 1 from hidden h where h.company = f.company_key and h.title = f.title_key)
      and not exists (select 1 from marks m where m.job_id = f.id and m.closed)
    order by f.company_key, f.title_key, f.posted_at desc, f.id
  ), picked as (
    select o.id, o.rule, row_number() over (order by o.fit is not distinct from 'yes' desc, o.rule is null and o.is_usual desc, o.is_plain desc, o.posted_at desc, o.id) as spot
    from openings o order by spot limit p_limit
  ), kept as (
    select m.job_id as id from marks m left join public.jobs j on j.id = m.job_id
    where m.saved and (m.closed_at is null or m.closed_at > now() - interval '7 days')
      and not exists (select 1 from used u where u.applied and u.company = public.employer_key(m.company) and u.title = public.title_key(m.title))
  )
  select id, coalesce(j.title, m.title), coalesce(j.company, m.company), coalesce(j.url, m.url), coalesce(j.apply_url, m.url), j.website, j.city, coalesce(j.remote, false),
    round(public.miles_between(s.lat, s.lon, j.lat, j.lon))::int, j.job_type, j.posted_at, j.added_at, j.min_years, j.pay_min, j.pay_max, j.pay_currency, coalesce(j.description, ''),
    p.id is not null, k.id is not null, coalesce(m.closed, false) or j.id is null, coalesce(m.opened, false), p.rule, r.fit, r.resume_id, coalesce(r.also, '{}'), coalesce(r.reason, '')
  from search s cross join (picked p full join kept k using (id))
  left join public.jobs j using (id)
  left join marks m on m.job_id = id
  left join public.job_reads r on r.user_id = p_user and r.job_id = id and r.read_key = s.read_key
  order by p.spot nulls last, j.posted_at desc nulls last, id
$$;

-- Outside public: a role that isn't the owner can't COPY into a table with
-- row level security, and every table in public has it.
-- https://www.postgresql.org/docs/17/sql-copy.html
create schema job_import;
create unlogged table job_import.jobs (like public.jobs including defaults including constraints);
create unlogged table job_import.places (like public.places including defaults including constraints);

create function public.merge_jobs(p_loaded text[]) returns int
language plpgsql security definer set search_path = '' as $$
declare
  had int := (select count(*) from public.jobs where source = any(p_loaded) and posted_at > now() - interval '29 days');
  got int := (select count(distinct id) from job_import.jobs);
begin
  if got < had * 0.7 then
    raise exception 'too few jobs: % of %', got, had;
  end if;
  p_loaded := array(select s from unnest(p_loaded) s where (select count(distinct id) from job_import.jobs where source = s)
    >= 0.7 * (select count(*) from public.jobs where source = s and posted_at > now() - interval '29 days'));
  delete from job_import.jobs i using public.blocked_employers b where b.key = public.employer_key(i.company);
  delete from public.job_marks m where m.kind = 'closed' and exists (select 1 from job_import.jobs i where i.id = m.job_id)
    and not exists (select 1 from public.jobs j where j.id = m.job_id);

  insert into public.jobs as j select distinct on (id) * from job_import.jobs order by id, posted_at desc on conflict (id) do update set
    (source, title, company, url, apply_url, city, country, remote, states, lat, lon, posted_at, min_years, pay_min, pay_max, pay_currency, description, website, job_type)
    = (excluded.source, excluded.title, excluded.company, excluded.url, excluded.apply_url, excluded.city, excluded.country, excluded.remote, excluded.states, excluded.lat, excluded.lon, excluded.posted_at, excluded.min_years, excluded.pay_min, excluded.pay_max, excluded.pay_currency, excluded.description, excluded.website, excluded.job_type)
    where to_jsonb(j) - 'added_at' is distinct from to_jsonb(excluded) - 'added_at';

  insert into public.job_marks (user_id, job_id, kind, title, company, url)
    select m.user_id, m.job_id, 'closed', m.title, m.company, m.url from public.job_marks m join public.jobs j on j.id = m.job_id
    where m.kind = 'saved' and j.source = any(p_loaded) and j.posted_at > now() - interval '29 days' and not exists (select 1 from job_import.jobs i where i.id = j.id)
    on conflict do nothing;
  delete from public.jobs j where not exists (select 1 from job_import.jobs i where i.id = j.id)
    and (j.source = any(p_loaded) or j.posted_at < now() - interval '30 days')
    and not exists (select 1 from public.job_marks m where m.job_id = j.id and m.kind = 'saved'
      and not exists (select 1 from public.job_marks c where c.user_id = m.user_id and c.job_id = m.job_id and c.kind = 'closed'));
  delete from public.jobs j using public.blocked_employers b where b.key = public.employer_key(j.company);
  delete from public.job_reads r where not exists (select 1 from public.jobs j where j.id = r.job_id);
  insert into public.places select * from job_import.places on conflict do nothing;
  truncate job_import.jobs, job_import.places;
  return (select count(*) from public.jobs);
end $$;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'jobs_importer') then
    create role jobs_importer login noinherit;
  end if;
end $$;
alter role jobs_importer set statement_timeout = '30min';

revoke all on schema job_import from public, anon, authenticated;
grant usage on schema job_import to jobs_importer;
grant select, insert, truncate on job_import.jobs, job_import.places to jobs_importer;

create function public.fail_job_runs(p_user uuid default null, p_run uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in
    update public.job_runs set state = 'failed'
    where state = 'running' and (p_user is null or user_id = p_user)
      and case when p_run is null then created_at < now() - interval '7 minutes' else id = p_run end
    returning user_id, created_at
  loop
    perform public.decrement_rate_limit(r.user_id, (r.created_at at time zone 'utc')::date);
  end loop;
end $$;

create function public.expire_job_copies() returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.tailored_resumes d set expires_at = null from public.users u where u.id = d.user_id and d.expires_at is not null and u.tier = 'hosted_pro';
  update public.cover_letters d set expires_at = null from public.users u where u.id = d.user_id and d.expires_at is not null and u.tier = 'hosted_pro';
  delete from public.tailored_resumes where expires_at < now();
  delete from public.cover_letters where expires_at < now();
  perform public.fail_job_runs();
  delete from public.job_runs where created_at < now() - interval '7 days';
  insert into public.job_marks (user_id, job_id, kind, title, company, url)
    select m.user_id, m.job_id, 'closed', m.title, m.company, m.url from public.job_marks m
    where m.kind = 'saved' and not exists (select 1 from public.jobs j where j.id = m.job_id)
    on conflict do nothing;
  delete from public.job_marks m using public.job_marks c where m.kind = 'saved' and c.kind = 'closed' and c.user_id = m.user_id and c.job_id = m.job_id and c.created_at < now() - interval '7 days';
  delete from public.job_marks m where m.kind in ('opened', 'closed') and m.created_at < now() - interval '30 days' and not exists (select 1 from public.jobs j where j.id = m.job_id);
end $$;
select cron.schedule('job-copies-expiry', '41 4 * * *', 'select public.expire_job_copies()');

revoke execute on function public.employer_key(text), public.title_key(text), public.any_phrase(text[]), public.starts_with_title(text, text[]), public.miles_between(float8, float8, float8, float8) from public, anon, authenticated;
revoke execute on function public.jobs_for(uuid, int), public.merge_jobs(text[]), public.fail_job_runs(uuid, uuid), public.expire_job_copies() from public, anon, authenticated;
grant execute on function public.jobs_for(uuid, int), public.fail_job_runs(uuid, uuid), public.expire_job_copies() to service_role;
grant execute on function public.merge_jobs(text[]) to jobs_importer;
