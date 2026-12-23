-- Up to 5 saved resumes per account, one of them selected (#650). Every
-- existing resume becomes its account's selected one. A row saved by the
-- functions from before this is too, so they keep working until they're replaced.
-- Covered by supabase/tests/database/multiple_resumes.test.sql.

set local lock_timeout = '5s';

alter table public.resumes
  drop constraint resumes_pkey,
  add column id uuid primary key default gen_random_uuid(),
  add column name_encrypted text,
  add column last_used_at timestamptz not null default now(),
  add column selected boolean not null default true;

update public.resumes set last_used_at = updated_at;

create index resumes_user_id_idx on public.resumes (user_id);
create unique index resumes_one_selected_idx on public.resumes (user_id) where selected;

create function public.check_resume_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- One insert at a time per account, so two uploads at once can't both be the fifth.
  perform 1 from public.users where id = new.user_id for update;
  if (select count(*) from public.resumes where user_id = new.user_id) >= 5 then
    raise exception 'An account can hold 5 resumes' using errcode = 'RL005';
  end if;
  return new;
end;
$$;

create trigger resumes_limit before insert on public.resumes
  for each row execute function public.check_resume_limit();

-- updated_at moves with the pick: extensions up to 1.16 upload their copy over
-- the selected resume unless the account's is newer.
create function public.select_resume(p_user_id uuid, p_id uuid)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  perform 1 from public.users where id = p_user_id for update;
  if not exists (select 1 from public.resumes where id = p_id and user_id = p_user_id) then
    return false;
  end if;
  update public.resumes set selected = false where user_id = p_user_id and selected and id <> p_id;
  update public.resumes set selected = true, last_used_at = now(), updated_at = now() where id = p_id;
  return true;
end;
$$;

create function public.add_resume(
  p_user_id uuid, p_id uuid, p_text_encrypted text, p_filename text,
  p_uploaded_at timestamptz, p_reader_version int, p_name_encrypted text, p_select boolean
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform 1 from public.users where id = p_user_id for update;
  insert into public.resumes (id, user_id, text_encrypted, filename, uploaded_at, reader_version, name_encrypted, selected)
  values (p_id, p_user_id, p_text_encrypted, p_filename, p_uploaded_at, p_reader_version, p_name_encrypted,
    not exists (select 1 from public.resumes where user_id = p_user_id));
  if p_select then
    perform public.select_resume(p_user_id, p_id);
  end if;
end;
$$;

-- Word files no saved resume and no tailored resume uses.
create function public.prune_resume_files(p_user_id uuid)
returns void
language sql
set search_path = ''
as $$
  delete from public.resume_files f
  where f.user_id = p_user_id
    and not exists (select 1 from public.resumes r where r.user_id = p_user_id and r.design_hash = f.hash)
    and not exists (select 1 from public.tailored_resumes t where t.user_id = p_user_id and t.source_hash = f.hash);
$$;

-- p_id null deletes the selected resume.
create function public.delete_resume(p_user_id uuid, p_id uuid)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_selected boolean;
begin
  perform 1 from public.users where id = p_user_id for update;
  delete from public.resumes
    where user_id = p_user_id and case when p_id is null then selected else id = p_id end
    returning selected into v_selected;
  if v_selected is null then
    return false;
  end if;
  if v_selected then
    update public.resumes set selected = true, updated_at = now()
      where id = (select id from public.resumes where user_id = p_user_id order by last_used_at desc limit 1);
  end if;
  perform public.prune_resume_files(p_user_id);
  return true;
end;
$$;

revoke all on function public.check_resume_limit() from public, anon, authenticated;
revoke all on function public.select_resume(uuid, uuid) from public, anon, authenticated;
revoke all on function public.add_resume(uuid, uuid, text, text, timestamptz, int, text, boolean) from public, anon, authenticated;
revoke all on function public.prune_resume_files(uuid) from public, anon, authenticated;
revoke all on function public.delete_resume(uuid, uuid) from public, anon, authenticated;
