-- Public result verification goes through the code-checked RPC only.
-- Keep the existing authenticated management grant and RLS policies intact.
revoke all privileges on table public.student_result_codes from anon;
