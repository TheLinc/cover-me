-- When the thank-you to a new Pro subscriber went out (#578). pro-thanks sets
-- it before sending, so retried webhook events and a second checkout by the
-- same user send nothing. Clients can't write users (migration 011).
alter table public.users add column pro_thanks_sent_at timestamptz;
