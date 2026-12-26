-- Return only sessions and terms for which the signed-in student has a published result.
create or replace function public.get_my_published_result_periods(p_school_id uuid)
returns table(session_id uuid,session_name text,term_id uuid,term_name text)
language plpgsql stable security definer set search_path = '' as $$
declare v_student_id uuid;
begin
  select s.id into v_student_id from public.students s
  where s.school_id=p_school_id and s.user_id=(select auth.uid()) and s.status='active';
  if v_student_id is null then raise exception 'Student account is not linked to an active school record' using errcode='42501'; end if;
  return query
  select distinct m.academic_session_id, a.name, m.term_id, t.name
  from public.result_master_lists m
  join public.academic_sessions a on a.school_id=m.school_id and a.id=m.academic_session_id
  join public.terms t on t.school_id=m.school_id and t.id=m.term_id
  where m.school_id=p_school_id and m.status='published'
    and exists(select 1 from jsonb_array_elements(m.snapshot->'students') student where student->>'student_id'=v_student_id::text)
  order by m.academic_session_id desc,m.term_id;
end $$;
revoke all on function public.get_my_published_result_periods(uuid) from public,anon;
grant execute on function public.get_my_published_result_periods(uuid) to authenticated;
;
