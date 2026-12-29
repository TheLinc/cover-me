begin;
create extension if not exists pgtap with schema extensions;

select plan(3);

insert into auth.users (id, email) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a@example.com');

select lives_ok(
  $$insert into public.job_applications (user_id, title) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'No posting')$$,
  'a job can be saved without posting text'
);
select lives_ok(
  $$insert into public.job_applications (user_id, title, description_encrypted, description_saved_at) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Both', 'x', now())$$,
  'posting text is saved with its date'
);
select throws_ok(
  $$insert into public.job_applications (user_id, title, description_encrypted) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'No date', 'x')$$,
  '23514', null, 'posting text needs its date, which is how the dashboard knows it exists'
);

select * from finish();
rollback;
