-- Clients can read their own row but not write it (011), so nobody can reset
-- their own send limit (#610).
alter table public.users
  add column install_email_count smallint not null default 0,
  add column install_email_sent_at timestamptz;
