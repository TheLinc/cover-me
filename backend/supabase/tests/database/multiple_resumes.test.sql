-- Several resumes per account (044). Run: pnpm db:test   (from backend/)
begin;
select plan(17);
delete from public.resumes;

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'alice@cover-me.test'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'bob@cover-me.test');

insert into public.resumes (user_id, text_encrypted) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'first');
select is((select selected from public.resumes), true, 'a resume saved without naming the new columns is the selected one');
select throws_ok($$insert into public.resumes (user_id, text_encrypted) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'x')$$,
  '23505', null, 'an account has one selected resume');

update public.resumes set id = 'aaaaaaaa-0000-4000-8000-000000000001', last_used_at = now() - interval '9 days', updated_at = now() - interval '9 days';
select public.add_resume('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', ('aaaaaaaa-0000-4000-8000-00000000000' || n)::uuid, 'text ' || n, n || '.docx', null, null, null)
from generate_series(2, 5) n;
select is((select id::text from public.resumes where selected), 'aaaaaaaa-0000-4000-8000-000000000001', 'only the first resume added is selected on its own');
select ok(public.select_resume('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'aaaaaaaa-0000-4000-8000-000000000003'), 'another can be selected');
select throws_ok($$select public.add_resume('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', gen_random_uuid(), 'x', null, null, null, null)$$,
  'RL005', null, 'a sixth is refused');
select throws_ok($$insert into public.resumes (user_id, text_encrypted, selected) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'x', false)$$,
  'RL005', null, 'a sixth is refused on a plain insert too');
select is((select id::text from public.resumes where selected), 'aaaaaaaa-0000-4000-8000-000000000003', 'a refused add leaves the pick alone');

select is(public.select_resume('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'aaaaaaaa-0000-4000-8000-000000000001'), false, 'another account''s resume cannot be selected');
select is(public.select_resume('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'aaaaaaaa-0000-4000-8000-000000000001'), true, 'select_resume finds the account''s own');
select is((select array_agg(id::text) from public.resumes where selected), array['aaaaaaaa-0000-4000-8000-000000000001'], 'and it is the only one selected');
select is((select updated_at from public.resumes where selected), now(), 'selecting moves updated_at, which older extensions compare');

insert into public.resume_files (user_id, hash, docx_encrypted) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', repeat('1', 64), 'saved resume'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', repeat('2', 64), 'tailored from'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', repeat('3', 64), 'nothing');
update public.resumes set design_hash = repeat('1', 64) where id = 'aaaaaaaa-0000-4000-8000-000000000001';
insert into public.tailored_resumes (user_id, resume_json_encrypted, source_hash) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'x', repeat('2', 64));
select public.prune_resume_files('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
select is((select array_agg(left(hash, 1) order by hash) from public.resume_files), array['1', '2'], 'only a file nothing uses is pruned');

update public.resumes set last_used_at = now() - interval '1 day' where id = 'aaaaaaaa-0000-4000-8000-000000000004';
update public.resumes set last_used_at = now() - interval '2 days' where id not in ('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000004');
select is(public.delete_resume('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'aaaaaaaa-0000-4000-8000-000000000001'), false, 'another account''s resume cannot be deleted');
select is(public.delete_resume('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', null), true, 'without an id, the selected one is deleted');
select is((select id::text from public.resumes where selected), 'aaaaaaaa-0000-4000-8000-000000000004', 'and the most recently used of the rest is selected');
select is((select array_agg(left(hash, 1)) from public.resume_files), array['2'], 'its file goes, a tailored resume''s stays');

select ok(
  not exists (
    select 1 from unnest(array['anon', 'authenticated']) r(role),
      unnest(array['add_resume(uuid,uuid,text,text,timestamptz,int,text)', 'select_resume(uuid,uuid)', 'delete_resume(uuid,uuid)', 'prune_resume_files(uuid)']) f(fn)
    where has_function_privilege(r.role, 'public.' || f.fn, 'execute')
  ),
  'clients cannot call the resume functions'
);

select * from finish();
rollback;
