-- applied_at is null until the person says they applied: a generated job starts in
-- 'applied' whether or not anything was sent (#540).
alter table public.job_applications
  add column applied_at timestamptz,
  add column closed_reason text check (closed_reason in ('rejected', 'withdrawn', 'no_reply'));
