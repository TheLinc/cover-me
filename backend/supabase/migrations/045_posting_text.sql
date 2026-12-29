alter table public.job_applications
  add column description_encrypted text,
  add column description_saved_at timestamptz,
  add constraint job_applications_description_dated
    check ((description_encrypted is null) = (description_saved_at is null));
