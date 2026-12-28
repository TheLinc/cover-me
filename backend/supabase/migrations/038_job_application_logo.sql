alter table public.job_applications
  add column logo text check (logo like 'https://%' and length(logo) <= 2048);
