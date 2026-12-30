-- Allow school managers to review assignments across their own tenant.
-- The existing teacher ownership policies remain unchanged.
create policy assignments_school_management_read on public.school_assignments
  for select to authenticated
  using (
    public.has_school_permission(school_id, 'assignments.read_assigned')
    or public.has_school_permission(school_id, 'assignments.manage_assigned')
  );
