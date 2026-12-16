-- The install-link function counts its sends here before it sends (#610), so
-- the first one goes out once by itself and "Send it again" has a limit.
-- Clients can read their own row but not write it (011).
alter table public.users
  add column install_email_count smallint not null default 0,
  add column install_email_sent_at timestamptz;
