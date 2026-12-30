-- Add completion tracking to terms. Existing term and result data are preserved.
alter table public.terms
  add column is_completed boolean not null default false,
  add column completed_at timestamptz,
  add column completed_by uuid references auth.users(id) on delete set null;
