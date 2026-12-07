-- Free letter updates (migration 036, #454): a token works for its own user
-- and posting, a set number of times. Run: pnpm db:test (from backend/)
begin;
select plan(7);

insert into auth.users (id, email) values
  ('41111111-1111-4111-8111-111111111111', 'revise-a@cover-me.test'),
  ('42222222-2222-4222-8222-222222222222', 'revise-b@cover-me.test');
insert into public.letter_revisions (id, user_id, job_hash) values
  ('4aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '41111111-1111-4111-8111-111111111111', 'posting-1');

select is(public.use_letter_revision('4aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '41111111-1111-4111-8111-111111111111', 'posting-1', 2), 'ok', 'the first update is allowed');
select is(public.use_letter_revision('4aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '41111111-1111-4111-8111-111111111111', 'posting-1', 2), 'ok', 'up to the cap');
select is(public.use_letter_revision('4aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '41111111-1111-4111-8111-111111111111', 'posting-1', 2), 'used_up', 'past the cap is refused');
select is(public.use_letter_revision('4aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '42222222-2222-4222-8222-222222222222', 'posting-1', 2), 'unknown', 'another user cannot use the token');
select is(public.use_letter_revision('4aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '41111111-1111-4111-8111-111111111111', 'posting-2', 2), 'unknown', 'the token does not work for another posting');

select ok(not has_function_privilege('authenticated', 'public.use_letter_revision(uuid, uuid, text, int)', 'execute'), 'clients cannot spend updates');
select ok(not has_table_privilege('authenticated', 'public.letter_revisions', 'select'), 'clients cannot read tokens');

select * from finish();
rollback;
