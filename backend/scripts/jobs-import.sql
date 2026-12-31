-- DuckDB, not Postgres.
create or replace temp macro public_address(x) as regexp_full_match(x, 'https?://([a-z0-9-]+\.)+[a-z]{2,}([/?#].*)?', 'i')
  and not regexp_matches(x, '^https?://[^/?#]*\.(local|localhost|internal|lan|home|corp)([/?#]|$)', 'i');

create or replace temp table office as
select global_id as id, left(trim(title), 300) as title, left(trim(company), 200) as company, url, apply_url, location, country_iso as country, (coalesce(is_remote, false) or regexp_matches(lower(coalesce(location, '')), '\bremote\b'))
    and coalesce(workplace_type, '') <> 'hybrid' and not regexp_matches(lower(concat_ws(' ', title, location)), 'hybrid') as remote,
  case when lat::double between -90 and 90 and lon::double between -180 and 180 then lat::double end as src_lat, case when src_lat is not null then lon::double end as src_lon, try_cast(posted_at as timestamptz) as posted_at,
  try_cast(salary_min as double) as smin, try_cast(salary_max as double) as smax, lower(salary_period) as period, case when regexp_full_match(trim(salary_currency), '[a-z]{3}', 'i') then upper(trim(salary_currency)) end as currency,
  left(description, 15000) as description, employment_type, company_website
from read_parquet(getvariable('url'))
where country_iso in ('US','CA') and is_stale is not true and public_address(url) and length(global_id) <= 300 and description is not null and length(description) >= 300 and not regexp_matches(lower(company), '^turing\b')
  and try_cast(posted_at as timestamptz) between now() - interval 30 day and now() + interval 1 day
  and not regexp_matches(lower(title),'engineer|developer|software|devops|data scien|architect|nurse|\brn\b|\blpn\b|physician|therap|technician|mechanic|driver|warehouse|cook|chef|server\b|barista|cashier|crew|store manager|shift|ai (expert|trainer|tutor)|skillbridge|restaurant|teacher|tutor|custodian|housekeep|electric|plumb|weld|machin|retail|stylist|security officer|caregiver|intern\b|internship|pharmac|surgical|dental|clinical|laborer|installer|insurance agent|1099|door to door|kitchen|food')
  and regexp_matches(lower(title),'marketing|brand manager|content (manager|specialist|strateg)|social media|communications (manager|specialist|coord|director)|public relations|copywriter|event(s)? (coord|manager|special)|human resources|\bhr\b|recruit|talent acq|people operations|payroll|benefits (special|admin|coord|anal|manager)|compensation|account(ant|ing)|financ|bookkeep|controller|accounts (pay|rec)|budget|treasury|auditor|tax |project (coord|manag|admin|special)|program (coord|manag|admin|special)|administrative|admin assist|executive assist|office (manager|admin|assist|coord|special)|receptionist|data entry|\bclerk|account (exec|manag|coord)|sales (oper|coord|manag|rep|exec|dev|special|support|admin)|business development|customer success|client (serv|success|relat)|operations (manag|coord|anal|special|assoc|direct|super)|business (oper|anal)|procurement|purchasing|buyer|supply chain (anal|coord|manag|special)|logistics (coord|anal|special)|medical (bill|cod|record|office|recep)|patient (access|serv|regist|account|coord|care coord)|healthcare admin|practice (manag|admin)|revenue cycle|scheduler');

create or replace temp table spots as
with l as (
  select distinct location, country, plain(location) as x from office where src_lat is null and location is not null
), w as (
  select *, string_split(x, ' ')[1:300] as words from l
), starts as (
  select *, unnest(range(1, len(words))) as i from w
), pieces as (
  select *, unnest(range(2, 8)) as n from starts
), found as (
  select p.location, p.country, s.state, s.lat, s.lon, s.state_first::int as rank, p.i, p.n
  from pieces p join spellings s on s.spelling = array_to_string(p.words[p.i : p.i + p.n - 1], ' ') and s.country = p.country
  where p.i + p.n - 1 <= len(p.words)
    and (not s.state_first or p.i = 1 or p.words[p.i - 1] in ('us', 'usa', 'states', 'america', 'canada'))
  union all
  select l.location, l.country, c.state, c.lat, c.lon, 2, 1, 1 from l join big_cities c
    on c.city = regexp_replace(l.x, ' (us|usa|united states|united states of america|canada)$', '') and c.country = l.country
)
select location, country, arg_min(state, (rank, i, -n)) as state, arg_min(lat, (rank, i, -n)) as lat, arg_min(lon, (rank, i, -n)) as lon from found group by all;

create or replace temp table away as
select id, country, ' ' || plain(title) || ' ' as title, ' ' || plain(coalesce(location, '')) || ' ' as location,
  regexp_matches(plain(coalesce(location, '')), '\b(us|usa|united states|america|americas|canada|anywhere|nationwide|national)\b') as whole_country
from office where remote;

create or replace temp table tied as
select id, list_distinct(list(code)) as states from (
select o.id, s.code
from office o left join spots p using (location, country) join states s on s.code = p.state
  or list_contains(regexp_extract_all(replace(coalesce(o.location, ''), '_', ' '), '\b[A-Z]{2}\b'), s.code)
  or length(s.name) > 2 and contains(' ' || plain(concat_ws(' ', o.location, o.title)) || ' ', ' ' || s.name || ' ')
where o.remote and s.country = o.country
union all
select a.id, c.state from away a join big_cities c on c.country = a.country
  and (contains(a.title, ' ' || c.city || ' ') or not a.whole_country and contains(a.location, ' ' || c.city || ' '))
union all
select a.id, unnest(r.codes) from away a join regions r on a.country = 'US'
  and (contains(a.title, ' ' || r.name || ' ') or contains(a.location, ' ' || r.name || ' '))
) group by id;

create or replace temp macro abroad(x) as regexp_matches(replace(x, 'new mexico', ''),
  '\b(honduras|el salvador|guatemala|colombia|mexico|costa rica|brazil|argentina|peru|latam|latin america|philippines|india|pakistan|south africa|nigeria|kenya|europe|emea|uk|united kingdom)\b');

create or replace temp table not_here as
select a.id from away a left join tied t using (id)
where abroad(a.title) and not regexp_matches(a.title, '\b(us|usa|canada)\b')
  or not a.whole_country and t.id is null and (abroad(a.location) or not regexp_matches(a.location, '^ *$|\b(remote|virtual|home|telecommute)\b'));

create or replace temp table found_jobs as
select o.id, getvariable('source') as source, o.title, o.company, o.url, case when public_address(o.apply_url) then o.apply_url else o.url end as apply_url, left(o.location, 1000) as city, o.country, o.remote, coalesce(t.states, []) as states,
  coalesce(o.src_lat, s.lat) as lat, coalesce(o.src_lon, s.lon) as lon, o.posted_at,
  case when try_cast(nullif(regexp_extract(lower(o.description), '(\d{1,2})\s*\+?\s*(?:(?:-|–|to)\s*\d{1,2}\s*\+?\s*)?(?:years?|yrs?)[^.\n]{0,40}experience', 1), '') as integer) between 1 and 15 then try_cast(nullif(regexp_extract(lower(o.description), '(\d{1,2})\s*\+?\s*(?:(?:-|–|to)\s*\d{1,2}\s*\+?\s*)?(?:years?|yrs?)[^.\n]{0,40}experience', 1), '') as integer) end as min_years,
  try_cast(case when o.period like 'hour%' then o.smin * 2080 when o.period like 'month%' then o.smin * 12 when o.period like 'year%' then o.smin end as bigint) as pay_min,
  try_cast(case when o.period like 'hour%' then o.smax * 2080 when o.period like 'month%' then o.smax * 12 when o.period like 'year%' then o.smax end as bigint) as pay_max,
  o.currency as pay_currency, o.description,
  nullif(regexp_extract(lower(o.company_website), '^https?://(?:(?:www|jobs|careers)\.)?((?:[a-z0-9-]+\.)+[a-z]{2,})(?:[:/?#]|$)', 1), '') as site,
  case when site not similar to '(.*\.)?(linkedin|facebook|instagram|twitter|youtube|google|indeed|linktr|x)\.[a-z]+' then site end as website,
  case when o.employment_type in ('FULL_TIME', 'PART_TIME', 'CONTRACT', 'TEMPORARY') then lower(o.employment_type) end as job_type, now() as added_at
from office o left join spots s using (location, country) left join tied t using (id)
where (o.remote or coalesce(o.src_lat, s.lat) is not null) and o.id not in (from not_here)
qualify row_number() over (partition by o.id order by o.posted_at desc) = 1;
