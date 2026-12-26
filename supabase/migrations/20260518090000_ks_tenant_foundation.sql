-- KS School Management SaaS: initial tenant and school operations schema.
-- This migration is local/version-controlled only. Review and approve before any remote application.

create extension if not exists pgcrypto;

create type public.school_status as enum ('trial', 'active', 'renewal_required', 'suspended');
create type public.membership_status as enum ('invited', 'active', 'suspended');
create type public.student_status as enum ('active', 'inactive');
create type public.student_pathway as enum ('general', 'science', 'arts', 'commerce');
create type public.subject_category as enum ('general', 'science', 'arts', 'commerce', 'shared');

create table public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 180),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  status public.school_status not null default 'trial',
  activated_at timestamptz,
  trial_ends_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.school_domains (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  hostname text not null unique check (hostname = lower(hostname) and hostname !~ '[/:[:space:]]'),
  is_primary boolean not null default false,
  is_verified boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index school_domains_one_primary_idx on public.school_domains(school_id) where is_primary;

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (length(trim(display_name)) between 1 and 160),
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.roles (
  id uuid primary key default gen_random_uuid(),
  role_key text not null unique check (role_key in ('platform_super_admin','school_proprietor','management','principal','vice_principal','bursar_accountant','teacher','administrative_staff','student')),
  label text not null
);
insert into public.roles(role_key,label) values
 ('platform_super_admin','Platform Super Admin'),('school_proprietor','School Proprietor'),('management','Management'),
 ('principal','Principal'),('vice_principal','Vice Principal'),('bursar_accountant','Bursar / Accountant'),
 ('teacher','Teacher'),('administrative_staff','Administrative Staff'),('student','Student')
on conflict (role_key) do nothing;

create table public.permissions (
  permission_key text primary key,
  description text not null
);
insert into public.permissions(permission_key,description) values
 ('school.dashboard.read','Read the school dashboard'),('school.roles.manage','Configure school role permissions'),
 ('school.settings.manage','Manage school settings'),('students.read','Read all school students'),
 ('students.manage','Register and edit school students'),('students.read_assigned','Read assigned students'),
 ('staff.read','Read staff records'),('staff.manage','Manage staff records'),('academics.read','Read classes, subjects and sessions'),
 ('academics.manage','Manage classes, subjects and sessions'),('academics.read_assigned','Read assigned academic records'),
 ('assignments.read_assigned','Read assigned class assignments'),('assignments.manage_assigned','Manage assigned class assignments'),
 ('results.read_published','Read published student results'),('results.enter_assigned','Submit assigned subject results'),
 ('results.review','Review results'),('results.approve','Approve result sets'),('results.publish','Publish approved results'),
 ('finance.read','Read school finance data'),('finance.manage','Manage school finance data'),
 ('announcements.read','Read school announcements'),('announcements.manage','Manage school announcements'),
 ('resources.read','Read permitted school resources'),('resources.manage','Manage school resources'),
 ('student.profile.read_self','Read own student profile'),('student.profile.update_self','Update permitted own profile fields')
on conflict (permission_key) do nothing;

create table public.school_role_permissions (
  school_id uuid not null references public.schools(id) on delete cascade,
  role_id uuid not null references public.roles(id) on delete cascade,
  permission_key text not null references public.permissions(permission_key) on delete cascade,
  allowed boolean not null,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (school_id, role_id, permission_key)
);

create table public.school_memberships (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role_id uuid not null references public.roles(id) on delete restrict,
  status public.membership_status not null default 'invited',
  created_at timestamptz not null default now(),
  unique (school_id,user_id)
);
create index school_memberships_user_idx on public.school_memberships(user_id, status);

create or replace function public.reject_platform_school_membership()
returns trigger language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from public.roles r where r.id = new.role_id and r.role_key = 'platform_super_admin') then
    raise exception 'Platform Super Admin is not a school membership role' using errcode = '23514';
  end if;
  return new;
end
$$;
create trigger school_memberships_role_guard before insert or update of role_id on public.school_memberships
for each row execute function public.reject_platform_school_membership();
revoke all on function public.reject_platform_school_membership() from public, anon, authenticated;

create table public.platform_super_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.academic_sessions (
  id uuid primary key default gen_random_uuid(), school_id uuid not null references public.schools(id) on delete cascade,
  name text not null check (length(trim(name)) between 4 and 24), starts_on date, ends_on date,
  is_current boolean not null default false, created_at timestamptz not null default now(),
  unique (school_id,name), unique (school_id,id), check (starts_on is null or ends_on is null or ends_on >= starts_on)
);
create unique index academic_sessions_one_current_idx on public.academic_sessions(school_id) where is_current;

create table public.terms (
  id uuid primary key default gen_random_uuid(), school_id uuid not null references public.schools(id) on delete cascade,
  academic_session_id uuid not null,
  name text not null check (length(trim(name)) between 2 and 60), sequence smallint not null check (sequence between 1 and 12),
  starts_on date, ends_on date, is_current boolean not null default false,
  unique (school_id,academic_session_id,sequence), unique (school_id,academic_session_id,name),
  foreign key (school_id,academic_session_id) references public.academic_sessions(school_id,id) on delete restrict,
  check (starts_on is null or ends_on is null or ends_on >= starts_on)
);
create unique index terms_one_current_idx on public.terms(school_id,academic_session_id) where is_current;

create table public.classes (
  id uuid primary key default gen_random_uuid(), school_id uuid not null references public.schools(id) on delete cascade,
  name text not null check (name in ('Playgroup','Creche','Nursery 1','Nursery 2','Nursery 3','Nursery 4','Nursery 5','Primary 1','Primary 2','Primary 3','Primary 4','Primary 5','Primary 6','JSS1','JSS2','JSS3','SS1','SS2','SS3')),
  level text generated always as (
    case when name in ('Playgroup','Creche','Nursery 1','Nursery 2','Nursery 3','Nursery 4','Nursery 5') then 'early_years'
      when name like 'Primary %' then 'primary'
      when name like 'JSS%' then 'junior_secondary'
      else 'senior_secondary' end
  ) stored,
  sort_order smallint not null check (sort_order between 1 and 19), created_at timestamptz not null default now(),
  unique(school_id,name), unique(school_id,sort_order), unique(school_id,id)
);

create table public.class_arms (
  id uuid primary key default gen_random_uuid(), school_id uuid not null references public.schools(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 24), created_at timestamptz not null default now(),
  unique(class_id,name), unique(school_id,id)
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(), school_id uuid not null references public.schools(id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 120), code text,
  category public.subject_category not null default 'general', is_active boolean not null default true,
  created_at timestamptz not null default now(), unique(school_id,name), unique(school_id,code), unique(school_id,id)
);

create table public.class_subjects (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  pathway public.student_pathway,
  is_required boolean not null default true,
  unique nulls not distinct(class_id,subject_id,pathway),
  foreign key (school_id,class_id) references public.classes(school_id,id) on delete cascade,
  foreign key (school_id,subject_id) references public.subjects(school_id,id) on delete cascade
);

create table public.staff (
  id uuid primary key default gen_random_uuid(), school_id uuid not null references public.schools(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  full_name text not null check (length(trim(full_name)) between 2 and 160),
  employee_number text not null check (length(trim(employee_number)) between 1 and 40),
  job_title text not null, department text, qualifications text, specialization text,
  employment_status text not null default 'active' check (employment_status in ('active','inactive','on_leave')),
  is_teacher boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(school_id,employee_number), unique(school_id,user_id), unique(school_id,id)
);
create index staff_school_status_idx on public.staff(school_id,employment_status,is_teacher);

create table public.teacher_assignments (
  id uuid primary key default gen_random_uuid(), school_id uuid not null references public.schools(id) on delete cascade,
  staff_id uuid not null, class_arm_id uuid not null, subject_id uuid not null,
  academic_session_id uuid not null, is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique(school_id,staff_id,class_arm_id,subject_id,academic_session_id),
  foreign key (school_id,staff_id) references public.staff(school_id,id) on delete cascade,
  foreign key (school_id,class_arm_id) references public.class_arms(school_id,id) on delete cascade,
  foreign key (school_id,subject_id) references public.subjects(school_id,id) on delete cascade,
  foreign key (school_id,academic_session_id) references public.academic_sessions(school_id,id) on delete restrict
);
create index teacher_assignments_staff_idx on public.teacher_assignments(school_id,staff_id,is_active);

create or replace function public.validate_teacher_assignment()
returns trigger language plpgsql set search_path = '' as $$
declare
  teacher_is_active boolean;
begin
  select (st.is_teacher and st.employment_status = 'active') into teacher_is_active
  from public.staff st where st.school_id = new.school_id and st.id = new.staff_id;
  if coalesce(teacher_is_active,false) is not true then
    raise exception 'Assignments require an active teacher profile in this school' using errcode = '23514';
  end if;
  return new;
end
$$;
create trigger teacher_assignments_validate before insert or update of school_id,staff_id on public.teacher_assignments
for each row execute function public.validate_teacher_assignment();
revoke all on function public.validate_teacher_assignment() from public, anon, authenticated;

create table public.students (
  id uuid primary key default gen_random_uuid(), school_id uuid not null references public.schools(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  full_name text not null check (length(trim(full_name)) between 2 and 160),
  registration_number text not null check (length(trim(registration_number)) between 1 and 40),
  gender text not null default '' check (gender in ('','Female','Male','Prefer not to say')),
  date_of_birth date, passport_path text,
  guardian_details jsonb not null default '{}'::jsonb check (jsonb_typeof(guardian_details) = 'object'),
  contact_details jsonb not null default '{}'::jsonb check (jsonb_typeof(contact_details) = 'object'),
  class_arm_id uuid, academic_session_id uuid,
  status public.student_status not null default 'active', pathway public.student_pathway,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(school_id,registration_number), unique(school_id,user_id), unique(school_id,id),
  foreign key (school_id,class_arm_id) references public.class_arms(school_id,id) on delete restrict,
  foreign key (school_id,academic_session_id) references public.academic_sessions(school_id,id) on delete restrict
);
create index students_school_class_idx on public.students(school_id,class_arm_id,status);

create table public.student_subject_enrolments (
  id uuid primary key default gen_random_uuid(), school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid not null, subject_id uuid not null, academic_session_id uuid not null,
  pathway public.student_pathway, starts_on date not null default current_date, ends_on date,
  created_at timestamptz not null default now(),
  foreign key (school_id,student_id) references public.students(school_id,id) on delete cascade,
  foreign key (school_id,subject_id) references public.subjects(school_id,id) on delete restrict,
  foreign key (school_id,academic_session_id) references public.academic_sessions(school_id,id) on delete restrict,
  check (ends_on is null or ends_on >= starts_on)
);
create index student_subject_enrolments_current_idx on public.student_subject_enrolments(school_id,student_id,academic_session_id) where ends_on is null;

create table public.student_pathway_history (
  id uuid primary key default gen_random_uuid(), school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid not null, previous_pathway public.student_pathway, new_pathway public.student_pathway not null,
  effective_on date not null, reason text not null check (length(trim(reason)) between 8 and 1000),
  changed_by uuid not null references auth.users(id) on delete restrict, created_at timestamptz not null default now(),
  foreign key (school_id,student_id) references public.students(school_id,id) on delete cascade
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  school_id uuid references public.schools(id) on delete set null,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null, entity_table text not null, entity_id text,
  old_values jsonb, new_values jsonb, created_at timestamptz not null default now()
);
create index audit_logs_school_created_idx on public.audit_logs(school_id,created_at desc);

create or replace function public.is_school_member(p_school_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.school_memberships m where m.school_id = p_school_id and m.user_id = (select auth.uid()) and m.status = 'active')
$$;

create or replace function public.has_school_role(p_school_id uuid, p_role_key text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.school_memberships m join public.roles r on r.id = m.role_id
    where m.school_id = p_school_id and m.user_id = (select auth.uid()) and m.status = 'active' and r.role_key = p_role_key
  )
$$;

create or replace function public.has_school_permission(p_school_id uuid, p_permission_key text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.school_memberships m
    join public.school_role_permissions rp on rp.school_id = m.school_id and rp.role_id = m.role_id
    where m.school_id = p_school_id and m.user_id = (select auth.uid()) and m.status = 'active'
      and rp.permission_key = p_permission_key and rp.allowed
  )
$$;

create or replace function public.resolve_school_for_host(p_host text)
returns table(school_id uuid, school_name text, school_status public.school_status)
language sql stable security definer set search_path = '' as $$
  select s.id, s.name, s.status from public.school_domains d join public.schools s on s.id = d.school_id
  where d.hostname = lower(trim(p_host)) and d.is_verified and s.status in ('trial','active','renewal_required')
  limit 1
$$;

create or replace function public.audit_row_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  old_json jsonb;
  new_json jsonb;
  row_school_id uuid;
  row_id text;
begin
  if tg_op <> 'INSERT' then old_json := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then new_json := to_jsonb(new); end if;
  row_school_id := coalesce((new_json->>'school_id')::uuid, (old_json->>'school_id')::uuid);
  row_id := coalesce(new_json->>'id', old_json->>'id');
  insert into public.audit_logs(school_id,actor_user_id,action,entity_table,entity_id,old_values,new_values)
  values (row_school_id,(select auth.uid()),lower(tg_op),tg_table_name,row_id,old_json,new_json);
  if tg_op = 'DELETE' then return old; end if;
  return new;
end
$$;

create or replace function public.change_student_pathway(
  p_school_id uuid, p_student_id uuid, p_new_pathway public.student_pathway, p_effective_on date, p_reason text
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  current_student public.students%rowtype;
  history_id uuid;
begin
  if not public.has_school_permission(p_school_id,'students.manage') then
    raise exception 'Not permitted to change student pathway' using errcode = '42501';
  end if;
  if p_new_pathway not in ('science','arts','commerce') then
    raise exception 'A senior secondary pathway must be Science, Arts, or Commerce' using errcode = '22023';
  end if;
  if length(trim(coalesce(p_reason,''))) < 8 then
    raise exception 'Provide a reason of at least 8 characters' using errcode = '22023';
  end if;
  select st.* into current_student from public.students st
  join public.class_arms ca on ca.school_id = st.school_id and ca.id = st.class_arm_id
  join public.classes c on c.school_id = ca.school_id and c.id = ca.class_id
  where st.school_id = p_school_id and st.id = p_student_id and c.name like 'SS%'
  for update of st;
  if not found then raise exception 'Student is not currently placed in a senior secondary class' using errcode = '22023'; end if;
  insert into public.student_pathway_history(school_id,student_id,previous_pathway,new_pathway,effective_on,reason,changed_by)
  values (p_school_id,p_student_id,current_student.pathway,p_new_pathway,coalesce(p_effective_on,current_date),trim(p_reason),(select auth.uid()))
  returning id into history_id;
  update public.students set pathway = p_new_pathway, updated_at = now() where id = p_student_id and school_id = p_school_id;
  return history_id;
end
$$;

create or replace function public.set_current_academic_session(p_school_id uuid, p_session_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_school_permission(p_school_id,'academics.manage') or public.has_school_role(p_school_id,'teacher') then
    raise exception 'Not permitted to change the current academic session' using errcode = '42501';
  end if;
  if not exists (select 1 from public.academic_sessions where school_id = p_school_id and id = p_session_id) then
    raise exception 'Academic session was not found for this school' using errcode = '22023';
  end if;
  update public.academic_sessions set is_current = false where school_id = p_school_id and is_current;
  update public.academic_sessions set is_current = true where school_id = p_school_id and id = p_session_id;
end
$$;

alter table public.schools enable row level security;
alter table public.school_domains enable row level security;
alter table public.profiles enable row level security;
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.school_role_permissions enable row level security;
alter table public.school_memberships enable row level security;
alter table public.platform_super_admins enable row level security;
alter table public.academic_sessions enable row level security;
alter table public.terms enable row level security;
alter table public.classes enable row level security;
alter table public.class_arms enable row level security;
alter table public.subjects enable row level security;
alter table public.class_subjects enable row level security;
alter table public.staff enable row level security;
alter table public.teacher_assignments enable row level security;
alter table public.students enable row level security;
alter table public.student_subject_enrolments enable row level security;
alter table public.student_pathway_history enable row level security;
alter table public.audit_logs enable row level security;

create policy profiles_self_read on public.profiles for select to authenticated using (user_id = (select auth.uid()));
create policy roles_authenticated_read on public.roles for select to authenticated using (true);
create policy permissions_authenticated_read on public.permissions for select to authenticated using (true);
create policy platform_admin_self_read on public.platform_super_admins for select to authenticated using (user_id = (select auth.uid()));

create policy schools_member_read on public.schools for select to authenticated using (public.is_school_member(id));
create policy domains_member_read on public.school_domains for select to authenticated using (public.is_school_member(school_id));
create policy memberships_self_or_permitted_read on public.school_memberships for select to authenticated using (user_id = (select auth.uid()) or public.has_school_permission(school_id,'school.roles.manage'));
create policy role_permissions_permitted_read on public.school_role_permissions for select to authenticated using (public.has_school_permission(school_id,'school.roles.manage'));
create policy role_permissions_permitted_write on public.school_role_permissions for all to authenticated using (public.has_school_permission(school_id,'school.roles.manage') and not public.has_school_role(school_id,'teacher')) with check (public.has_school_permission(school_id,'school.roles.manage') and not public.has_school_role(school_id,'teacher'));
create policy sessions_read on public.academic_sessions for select to authenticated using (public.has_school_permission(school_id,'academics.read') or public.has_school_permission(school_id,'academics.manage'));
create policy sessions_manage on public.academic_sessions for all to authenticated using (public.has_school_permission(school_id,'academics.manage') and not public.has_school_role(school_id,'teacher')) with check (public.has_school_permission(school_id,'academics.manage') and not public.has_school_role(school_id,'teacher'));
create policy terms_read on public.terms for select to authenticated using (public.has_school_permission(school_id,'academics.read') or public.has_school_permission(school_id,'academics.manage'));
create policy terms_manage on public.terms for all to authenticated using (public.has_school_permission(school_id,'academics.manage') and not public.has_school_role(school_id,'teacher')) with check (public.has_school_permission(school_id,'academics.manage') and not public.has_school_role(school_id,'teacher'));
create policy classes_read on public.classes for select to authenticated using (((public.has_school_permission(school_id,'academics.read') or public.has_school_permission(school_id,'academics.manage')) and not public.has_school_role(school_id,'teacher')) or exists (
  select 1 from public.teacher_assignments ta join public.staff st on st.school_id = ta.school_id and st.id = ta.staff_id
  join public.class_arms ca on ca.school_id = ta.school_id and ca.id = ta.class_arm_id
  where ta.school_id = classes.school_id and ca.class_id = classes.id and ta.is_active and st.user_id = (select auth.uid()) and st.is_teacher and st.employment_status = 'active'
));
create policy classes_manage on public.classes for all to authenticated using (public.has_school_permission(school_id,'academics.manage') and not public.has_school_role(school_id,'teacher')) with check (public.has_school_permission(school_id,'academics.manage') and not public.has_school_role(school_id,'teacher'));
create policy class_arms_read on public.class_arms for select to authenticated using (((public.has_school_permission(school_id,'academics.read') or public.has_school_permission(school_id,'academics.manage')) and not public.has_school_role(school_id,'teacher')) or exists (
  select 1 from public.teacher_assignments ta join public.staff st on st.school_id = ta.school_id and st.id = ta.staff_id
  where ta.school_id = class_arms.school_id and ta.class_arm_id = class_arms.id and ta.is_active and st.user_id = (select auth.uid()) and st.is_teacher and st.employment_status = 'active'
));
create policy class_arms_manage on public.class_arms for all to authenticated using (public.has_school_permission(school_id,'academics.manage') and not public.has_school_role(school_id,'teacher')) with check (public.has_school_permission(school_id,'academics.manage') and not public.has_school_role(school_id,'teacher'));
create policy subjects_read on public.subjects for select to authenticated using (((public.has_school_permission(school_id,'academics.read') or public.has_school_permission(school_id,'academics.manage')) and not public.has_school_role(school_id,'teacher')) or exists (
  select 1 from public.teacher_assignments ta join public.staff st on st.school_id = ta.school_id and st.id = ta.staff_id
  where ta.school_id = subjects.school_id and ta.subject_id = subjects.id and ta.is_active and st.user_id = (select auth.uid()) and st.is_teacher and st.employment_status = 'active'
));
create policy subjects_manage on public.subjects for all to authenticated using (public.has_school_permission(school_id,'academics.manage') and not public.has_school_role(school_id,'teacher')) with check (public.has_school_permission(school_id,'academics.manage') and not public.has_school_role(school_id,'teacher'));
create policy class_subjects_read on public.class_subjects for select to authenticated using (((public.has_school_permission(school_id,'academics.read') or public.has_school_permission(school_id,'academics.manage')) and not public.has_school_role(school_id,'teacher')) or exists (
  select 1 from public.teacher_assignments ta
  join public.class_arms ca on ca.school_id = ta.school_id and ca.id = ta.class_arm_id
  join public.staff st on st.school_id = ta.school_id and st.id = ta.staff_id
  where ta.school_id = class_subjects.school_id and ca.class_id = class_subjects.class_id and ta.subject_id = class_subjects.subject_id and ta.is_active and st.user_id = (select auth.uid()) and st.is_teacher and st.employment_status = 'active'
));
create policy class_subjects_manage on public.class_subjects for all to authenticated using (public.has_school_permission(school_id,'academics.manage') and not public.has_school_role(school_id,'teacher')) with check (public.has_school_permission(school_id,'academics.manage') and not public.has_school_role(school_id,'teacher'));
create policy staff_read on public.staff for select to authenticated using (public.has_school_permission(school_id,'staff.read') or public.has_school_permission(school_id,'staff.manage') or (user_id = (select auth.uid()) and public.is_school_member(school_id)));
create policy staff_manage on public.staff for all to authenticated using (public.has_school_permission(school_id,'staff.manage') and not public.has_school_role(school_id,'teacher')) with check (public.has_school_permission(school_id,'staff.manage') and not public.has_school_role(school_id,'teacher'));
create policy teacher_assignments_read on public.teacher_assignments for select to authenticated using (
  public.has_school_permission(school_id,'academics.read') or public.has_school_permission(school_id,'academics.manage') or exists (
    select 1 from public.staff st where st.school_id = teacher_assignments.school_id and st.id = teacher_assignments.staff_id
      and st.user_id = (select auth.uid()) and st.is_teacher and st.employment_status = 'active' and teacher_assignments.is_active
  )
);
create policy teacher_assignments_manage on public.teacher_assignments for all to authenticated using (public.has_school_permission(school_id,'academics.manage') and not public.has_school_role(school_id,'teacher')) with check (public.has_school_permission(school_id,'academics.manage') and not public.has_school_role(school_id,'teacher'));
create policy students_read on public.students for select to authenticated using (
  public.has_school_permission(school_id,'students.read') or public.has_school_permission(school_id,'students.manage')
  or (user_id = (select auth.uid()) and public.has_school_permission(school_id,'student.profile.read_self'))
  or (public.has_school_permission(school_id,'students.read_assigned') and exists (
    select 1 from public.teacher_assignments ta join public.staff st on st.school_id = ta.school_id and st.id = ta.staff_id
    where ta.school_id = students.school_id and ta.class_arm_id = students.class_arm_id and ta.is_active and st.user_id = (select auth.uid()) and st.is_teacher and st.employment_status = 'active'
  ))
);
create policy students_manage on public.students for insert to authenticated with check (public.has_school_permission(school_id,'students.manage'));
create policy students_update on public.students for update to authenticated using (public.has_school_permission(school_id,'students.manage')) with check (public.has_school_permission(school_id,'students.manage'));
create policy students_no_delete on public.students for delete to authenticated using (false);
create policy student_subjects_read on public.student_subject_enrolments for select to authenticated using (
  public.has_school_permission(school_id,'academics.read') or public.has_school_permission(school_id,'academics.manage')
  or exists (select 1 from public.students st where st.school_id = student_subject_enrolments.school_id and st.id = student_subject_enrolments.student_id and st.user_id = (select auth.uid()))
);
create policy student_subjects_manage on public.student_subject_enrolments for all to authenticated using (public.has_school_permission(school_id,'academics.manage')) with check (public.has_school_permission(school_id,'academics.manage'));
create policy pathway_history_read on public.student_pathway_history for select to authenticated using (public.has_school_permission(school_id,'students.manage'));
create policy audit_school_read on public.audit_logs for select to authenticated using (school_id is not null and public.has_school_permission(school_id,'school.roles.manage'));

create trigger students_audit after insert or update or delete on public.students for each row execute function public.audit_row_change();
create trigger staff_audit after insert or update or delete on public.staff for each row execute function public.audit_row_change();
create trigger teacher_assignments_audit after insert or update or delete on public.teacher_assignments for each row execute function public.audit_row_change();
create trigger school_role_permissions_audit after insert or update or delete on public.school_role_permissions for each row execute function public.audit_row_change();

grant usage on schema public to authenticated, anon;
grant select on public.roles, public.permissions to authenticated;
grant select on public.platform_super_admins, public.profiles, public.schools, public.school_domains, public.school_memberships, public.school_role_permissions to authenticated;
grant select on public.audit_logs to authenticated;
grant select on public.staff, public.teacher_assignments to authenticated;
grant insert, update on public.staff, public.teacher_assignments to authenticated;
grant select, insert on public.students to authenticated;
grant update (full_name,registration_number,gender,date_of_birth,passport_path,guardian_details,contact_details,class_arm_id,academic_session_id,status,updated_at) on public.students to authenticated;
grant select on public.student_subject_enrolments, public.student_pathway_history to authenticated;
grant insert, update on public.student_subject_enrolments to authenticated;
grant select, insert, update, delete on public.academic_sessions, public.terms, public.classes, public.class_arms, public.subjects, public.class_subjects to authenticated;
grant execute on function public.is_school_member(uuid), public.has_school_role(uuid,text), public.has_school_permission(uuid,text) to authenticated;
grant execute on function public.resolve_school_for_host(text) to anon, authenticated;
grant execute on function public.change_student_pathway(uuid,uuid,public.student_pathway,date,text) to authenticated;
grant execute on function public.set_current_academic_session(uuid,uuid) to authenticated;
revoke all on function public.audit_row_change() from public, anon, authenticated;
revoke all on function public.change_student_pathway(uuid,uuid,public.student_pathway,date,text) from public, anon;
revoke all on function public.set_current_academic_session(uuid,uuid) from public, anon;
grant execute on function public.change_student_pathway(uuid,uuid,public.student_pathway,date,text) to authenticated;
grant execute on function public.set_current_academic_session(uuid,uuid) to authenticated;
revoke all on function public.is_school_member(uuid), public.has_school_role(uuid,text), public.has_school_permission(uuid,text) from public, anon;
revoke all on function public.resolve_school_for_host(text) from public;
grant execute on function public.is_school_member(uuid), public.has_school_role(uuid,text), public.has_school_permission(uuid,text) to authenticated;
grant execute on function public.resolve_school_for_host(text) to anon, authenticated;
