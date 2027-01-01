-- Let the active school proprietor change the lowercase sign-in code.
-- School codes are unique slugs and are not authentication secrets.

create or replace function public.update_my_school_code(p_school_id uuid, p_new_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_new_code text := lower(trim(coalesce(p_new_code, '')));
  v_old_code text;
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in as the school proprietor to change this code' using errcode = '42501';
  end if;

  if length(v_new_code) > 60 or v_new_code !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    raise exception 'Use lowercase letters and numbers, with single hyphens between words' using errcode = '22023';
  end if;

  if not public.has_school_role(p_school_id, 'school_proprietor')
     or not public.has_school_permission(p_school_id, 'school.settings.manage') then
    raise exception 'Only the school proprietor can change the school code' using errcode = '42501';
  end if;

  select s.slug into v_old_code
  from public.schools s
  where s.id = p_school_id
  for update;

  if not found then
    raise exception 'School was not found' using errcode = 'P0002';
  end if;

  if v_old_code = v_new_code then
    return v_old_code;
  end if;

  begin
    update public.schools
    set slug = v_new_code, updated_at = now()
    where id = p_school_id;
  exception when unique_violation then
    raise exception 'That school code is already in use' using errcode = '23505';
  end;

  insert into public.audit_logs(school_id, actor_user_id, action, entity_table, entity_id, old_values, new_values)
  values (p_school_id, (select auth.uid()), 'school_code.updated', 'schools', p_school_id::text,
          jsonb_build_object('slug', v_old_code), jsonb_build_object('slug', v_new_code));

  return v_new_code;
end;
$$;

revoke all on function public.update_my_school_code(uuid, text) from public, anon;
grant execute on function public.update_my_school_code(uuid, text) to authenticated;

