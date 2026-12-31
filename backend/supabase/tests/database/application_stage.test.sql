-- Application stages (020): the default, the CHECK, the old "got an
-- interview" column being gone (029), and that a client can't change a stage (033).
-- Run: pnpm db:test   (from backend/)
begin;
select plan(9);

insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'alice@cover-me.test'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'bob@cover-me.test');

insert into public.job_applications (id, user_id, title, company, url) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Engineer', 'Acme', 'https://example.com/a'),
  ('bbbbbbbb-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Designer', 'Globex', 'https://example.com/b');

select is(
  (select stage from public.job_applications where id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  'applied', 'a new application starts in applied'
);
select is(
  (select stage_changed_at from public.job_applications where id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  null, 'stage_changed_at stays null until the stage is changed'
);
select throws_ok(
  $$update public.job_applications set stage = 'saved' where id = 'aaaaaaaa-0000-4000-8000-000000000001'$$,
  '23514', null, 'the CHECK rejects a stage outside the four'
);

select hasnt_column('public', 'job_applications', 'interview_at',
  'the old interview_at column is gone (029)');

select is(
  (select applied_at from public.job_applications where id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  null, 'applied_at stays null until the person says they applied (048)'
);
select lives_ok(
  $$update public.job_applications set closed_reason = 'no_reply' where id = 'aaaaaaaa-0000-4000-8000-000000000001'$$,
  'closed_reason takes a known reason (048)'
);
select throws_ok(
  $$update public.job_applications set closed_reason = 'bored' where id = 'aaaaaaaa-0000-4000-8000-000000000001'$$,
  '23514', null, 'the CHECK rejects an unknown closed_reason'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","role":"authenticated"}', true);
select throws_ok(
  $$update public.job_applications set stage = 'closed' where id = 'bbbbbbbb-0000-4000-8000-000000000001'$$,
  '42501', null, 'a client cannot write job_applications'
);
reset role;
select is(
  (select stage from public.job_applications where id = 'bbbbbbbb-0000-4000-8000-000000000001'),
  'applied', 'cannot change another user''s stage'
);

select * from finish();
rollback;
