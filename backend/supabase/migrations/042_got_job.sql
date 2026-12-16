-- When they said they got a job, with our button or as their reason on Stripe's cancel page (#543).
alter table public.users add column got_job_at timestamptz;
