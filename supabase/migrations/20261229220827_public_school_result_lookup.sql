-- Public school sites may show only school-wide published announcements and
-- verify an individual published result using that student's registration
-- number and high-entropy result code. Direct table access remains unchanged.

alter table public.student_result_codes
  add column if not exists verification_uses smallint not null default 0;

do $$
begin
  if not exists (
    select 1 from pg_catalog.pg_constraint
    where conrelid = 'public.student_result_codes'::regclass
      and conname = 'student_result_codes_verification_uses_range'
  ) then
    alter table public.student_result_codes
      add constraint student_result_codes_verification_uses_range
      check (verification_uses between 0 and 5);
  end if;
end
$$;

create or replace function public.get_public_school_site_for_host(p_host text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'school_id', s.id,
    'school_name', s.name,
    'logo_object_path', b.logo_object_path,
    'primary_color', b.primary_color,
    'accent_color', b.accent_color,
    'announcements', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', public_items.id,
        'title', public_items.title,
        'body', public_items.body,
        'published_at', public_items.published_at
      ) order by public_items.published_at desc)
      from (
        select a.id, a.title, a.body, a.published_at
        from public.announcements a
        where a.school_id = s.id
          and a.audience = 'all'
          and a.published_at is not null
        order by a.published_at desc
        limit 8
      ) public_items
    ), '[]'::jsonb)
  )
  from public.school_domains d
  join public.schools s on s.id = d.school_id
  left join public.school_branding b on b.school_id = s.id
  where length(coalesce(trim(p_host), '')) between 1 and 253
    and d.hostname = lower(trim(p_host))
    and d.is_verified
    and s.status in ('trial', 'active', 'renewal_required')
  limit 1;
$$;

create or replace function public.verify_public_student_result(
  p_host text,
  p_registration_number text,
  p_result_code text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_school_id uuid;
  v_school_name text;
  v_student_id uuid;
  v_master_list_id uuid;
  v_student_result jsonb;
  v_term_name text;
  v_session_name text;
  v_version integer;
  v_traits jsonb;
begin
  if length(coalesce(trim(p_host), '')) not between 1 and 253
    or length(coalesce(trim(p_registration_number), '')) not between 1 and 40
    or upper(trim(coalesce(p_result_code, ''))) !~ '^[A-F0-9]{32}$' then
    raise exception 'The result details could not be verified.' using errcode = '22023';
  end if;

  select s.id, s.name into v_school_id, v_school_name
  from public.school_domains d
  join public.schools s on s.id = d.school_id
  where d.hostname = lower(trim(p_host))
    and d.is_verified
    and s.status in ('trial', 'active', 'renewal_required')
  limit 1;
  if v_school_id is null then
    raise exception 'The result details could not be verified.' using errcode = '42501';
  end if;

  select s.id into v_student_id
  from public.students s
  where s.school_id = v_school_id
    and upper(trim(s.registration_number)) = upper(trim(p_registration_number))
  limit 1;
  if v_student_id is null then
    raise exception 'The result details could not be verified.' using errcode = '42501';
  end if;

  -- The conditional update is atomic: concurrent requests cannot consume a
  -- code beyond five successful report views.
  update public.student_result_codes c
  set verification_uses = c.verification_uses + 1
  from public.result_master_lists m
  where c.school_id = v_school_id
    and c.student_id = v_student_id
    and c.result_code = upper(trim(p_result_code))
    and c.verification_uses < 5
    and m.school_id = c.school_id
    and m.id = c.master_list_id
    and m.status = 'published'
  returning c.master_list_id into v_master_list_id;
  if v_master_list_id is null then
    raise exception 'The result details could not be verified, or this code has reached its five-view limit.' using errcode = '42501';
  end if;

  select student, ses.name, t.name, m.version
  into v_student_result, v_session_name, v_term_name, v_version
  from public.result_master_lists m
  join public.academic_sessions ses on ses.school_id = m.school_id and ses.id = m.academic_session_id
  join public.terms t on t.school_id = m.school_id and t.id = m.term_id
  cross join lateral jsonb_array_elements(m.snapshot->'students') student
  where m.school_id = v_school_id
    and m.id = v_master_list_id
    and student->>'student_id' = v_student_id::text
    and m.status = 'published';

  if v_student_result is null then
    raise exception 'The published result could not be found.' using errcode = 'P0002';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'trait_code', tr.trait_code,
    'rating', tr.rating,
    'teacher_comment', tr.teacher_comment,
    'principal_comment', tr.principal_comment
  ) order by tr.trait_code), '[]'::jsonb)
  into v_traits
  from public.student_result_traits tr
  where tr.school_id = v_school_id
    and tr.master_list_id = v_master_list_id
    and tr.student_id = v_student_id;

  return jsonb_build_object(
    'school_name', v_school_name,
    'session_name', v_session_name,
    'term_name', v_term_name,
    'version', v_version,
    'student_result', v_student_result,
    'traits', v_traits
  );
end
$$;

revoke all on function public.get_public_school_site_for_host(text) from public, anon, authenticated;
revoke all on function public.verify_public_student_result(text, text, text) from public, anon, authenticated;
grant execute on function public.get_public_school_site_for_host(text) to anon, authenticated;
grant execute on function public.verify_public_student_result(text, text, text) to anon, authenticated;
