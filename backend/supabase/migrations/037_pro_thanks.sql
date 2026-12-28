-- pro-thanks sets this before it sends, so retried webhook events and a later
-- checkout by the same user send nothing (#578). Clients can't write users (011).
alter table public.users add column pro_thanks_sent_at timestamptz;
