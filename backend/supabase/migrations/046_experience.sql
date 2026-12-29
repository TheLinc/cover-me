create table public.experience (
  user_id           uuid        primary key references public.users(id) on delete cascade,
  data_encrypted    text        not null,
  first_asked_at    timestamptz,
  first_answered_at timestamptz
);

alter table public.experience enable row level security;
revoke all on public.experience from anon, authenticated;
grant select, insert, update, delete on public.experience to service_role;
