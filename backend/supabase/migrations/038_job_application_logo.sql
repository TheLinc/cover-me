-- The employer's logo the extension read with the posting, shown on saved jobs (#427).
alter table public.job_applications
  add column logo text check (logo like 'https://%' and length(logo) <= 2048);
