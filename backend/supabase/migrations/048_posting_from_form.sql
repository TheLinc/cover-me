alter table public.job_applications
  add column description_from_form boolean not null default false;
