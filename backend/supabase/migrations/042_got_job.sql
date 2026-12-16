-- Stripe has no "found a job" reason for cancelling, so this is the only record of a hire (#543).
alter table public.users add column got_job_at timestamptz;
