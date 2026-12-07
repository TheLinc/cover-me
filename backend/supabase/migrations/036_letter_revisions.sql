-- Updating a letter with the answers under it is free (#454), so each hosted
-- letter gets a row here, and its id is the token the extension sends back to
-- update it. The row ties the token to its user and posting and counts updates,
-- so the free call can't be used for any text or without end.

create table public.letter_revisions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  job_hash text not null,
  used integer not null default 0,
  created_at timestamptz not null default now()
);

create index letter_revisions_user_id_idx on public.letter_revisions (user_id);

-- Server-only, like answer_counts in 032: RLS with no policies, and no client grants.
alter table public.letter_revisions enable row level security;
revoke all on public.letter_revisions from anon, authenticated;

-- 'ok' takes one update; 'used_up' when the letter has had p_cap; 'unknown'
-- when the token isn't this user's letter for this posting.
create or replace function public.use_letter_revision(p_id uuid, p_user_id uuid, p_job_hash text, p_cap int)
returns text
language plpgsql
set search_path = ''
as $$
begin
  update public.letter_revisions set used = used + 1
  where id = p_id and user_id = p_user_id and job_hash = p_job_hash and used < p_cap;
  if found then return 'ok'; end if;
  if exists (select 1 from public.letter_revisions where id = p_id and user_id = p_user_id and job_hash = p_job_hash) then
    return 'used_up';
  end if;
  return 'unknown';
end;
$$;

revoke all on function public.use_letter_revision(uuid, uuid, text, int) from public, anon, authenticated;
