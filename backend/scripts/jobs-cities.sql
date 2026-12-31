-- DuckDB, not Postgres.
create or replace macro plain(x) as trim(regexp_replace(regexp_replace(regexp_replace(
  replace(strip_accents(lower(x)), '.', ''), '[;|/]', ' ; ', 'g'), '[^a-z0-9;]+', ' ', 'g'), '\bst\b', 'saint', 'g'));

create or replace table states as select * from (values
 ('alabama','AL'),('alaska','AK'),('arizona','AZ'),('arkansas','AR'),('california','CA'),('colorado','CO'),('connecticut','CT'),('delaware','DE'),('district of columbia','DC'),('florida','FL'),('georgia','GA'),('hawaii','HI'),('idaho','ID'),('illinois','IL'),('indiana','IN'),('iowa','IA'),('kansas','KS'),('kentucky','KY'),('louisiana','LA'),('maine','ME'),('maryland','MD'),('massachusetts','MA'),('michigan','MI'),('minnesota','MN'),('mississippi','MS'),('missouri','MO'),('montana','MT'),('nebraska','NE'),('nevada','NV'),('new hampshire','NH'),('new jersey','NJ'),('new mexico','NM'),('new york','NY'),('north carolina','NC'),('north dakota','ND'),('ohio','OH'),('oklahoma','OK'),('oregon','OR'),('pennsylvania','PA'),('rhode island','RI'),('south carolina','SC'),('south dakota','SD'),('tennessee','TN'),('texas','TX'),('utah','UT'),('vermont','VT'),('virginia','VA'),('washington','WA'),('west virginia','WV'),('wisconsin','WI'),('wyoming','WY'),
 ('alberta','AB'),('british columbia','BC'),('manitoba','MB'),('new brunswick','NB'),('newfoundland and labrador','NL'),('nova scotia','NS'),('ontario','ON'),('prince edward island','PE'),('quebec','QC'),('saskatchewan','SK')) x(name, code);
alter table states add column country varchar;
update states set country = case when code in ('AB','BC','MB','NB','NL','NS','ON','PE','QC','SK') then 'CA' else 'US' end;
insert into states select lower(code), code, country from states;

create or replace table regions as select * from (values
 ('bay area',['CA']),('west coast',['CA','OR','WA']),('east coast',['ME','NH','MA','RI','CT','NY','NJ','PA','DE','MD','DC','VA','NC','SC','GA','FL']),
 ('midwest',['OH','MI','IN','IL','WI','MN','IA','MO','ND','SD','NE','KS']),('northeast',['ME','NH','VT','MA','RI','CT','NY','NJ','PA']),
 ('southeast',['VA','NC','SC','GA','FL','AL','MS','TN','KY','LA','AR'])) x(name, codes);

create or replace table cities as
with raw as (
  select plain(column02) as city, column02 as name, column08 as country, column04::double as lat, column05::double as lon, column14::bigint as pop,
    case when column08 = 'US' then column10 else map {'01':'AB','02':'BC','03':'MB','04':'NB','05':'NL','07':'NS','08':'ON','09':'PE','10':'QC','11':'SK'}[column10] end as state
  from read_csv(getvariable('cities'), delim='\t', header=false, quote='', all_varchar=true) where column08 in ('US','CA')
), named as (
  select * from raw union all select 'new york', 'New York', country, lat, lon, pop, state from raw where city = 'new york city'
), sized as (
  select *, first_value(lat) over w as top_lat, first_value(lon) over w as top_lon, first_value(pop) over w as top_pop
  from named where state is not null window w as (partition by city, country, state order by pop desc)
)
select city, arg_max(name, pop) as name, country, state, arg_max(lat, pop) as lat, arg_max(lon, pop) as lon, max(pop) as pop from sized group by city, country, state
having not bool_or(pop * 2 > top_pop and abs(lat - top_lat) + abs(lon - top_lon) > 0.7);

create or replace table spellings as
with names as (select c.*, s.name as st from cities c join states s on s.code = c.state and s.country = c.country)
select spelling, country, state_first, arg_max(state, pop) as state, arg_max(lat, pop) as lat, arg_max(lon, pop) as lon from (
  select city || ' ' || st as spelling, country, false as state_first, state, lat, lon, pop from names
  union all select st || ' ' || city, country, true, state, lat, lon, pop from names
) group by all;

create or replace table big_cities as
select city, country, arg_max(state, pop) as state, arg_max(lat, pop) as lat, arg_max(lon, pop) as lon from cities group by all having max(pop) > 150000;
