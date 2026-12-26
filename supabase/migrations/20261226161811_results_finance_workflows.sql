-- KS results and atomic finance workflow. Additive migration; preserves existing payment and receipt triggers.
-- It adds component-level results/publication history and atomic fee-payment reservations.
-- Existing result_submissions, student_scores, amount_paid_kobo, and payment triggers are preserved.

-- 1. Assessment scheme and component configuration.
create table public.assessment_schemes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  academic_session_id uuid not null,
  term_id uuid not null,
  class_arm_id uuid not null,
  name text not null check (length(trim(name)) between 2 and 100),
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (school_id,id),
  unique (school_id,academic_session_id,term_id,class_arm_id),
  foreign key (school_id,academic_session_id) references public.academic_sessions(school_id,id) on delete restrict,
  foreign key (school_id,term_id) references public.terms(school_id,id) on delete restrict,
  foreign key (school_id,class_arm_id) references public.class_arms(school_id,id) on delete restrict
);

create table public.assessment_components (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  scheme_id uuid not null,
  code text not null check (code ~ '^[A-Z0-9_]{1,24}$'),
  name text not null check (length(trim(name)) between 1 and 80),
  maximum_score numeric(7,2) not null check (maximum_score > 0),
  sort_order smallint not null check (sort_order between 1 and 30),
  created_at timestamptz not null default now(),
  unique (school_id,id),
  unique (school_id,scheme_id,code),
  foreign key (school_id,scheme_id) references public.assessment_schemes(school_id,id) on delete restrict
);

alter table public.result_submissions add column assessment_scheme_id uuid;
alter table public.result_submissions add column teacher_comment text not null default '';
alter table public.result_submissions
  add constraint result_submissions_assessment_scheme_fkey
  foreign key (school_id,assessment_scheme_id) references public.assessment_schemes(school_id,id) on delete restrict;

create table public.assessment_component_scores (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  result_submission_id uuid not null,
  student_id uuid not null,
  component_id uuid not null,
  score numeric(7,2) not null check (score >= 0),
  updated_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id,result_submission_id,student_id,component_id),
  foreign key (school_id,result_submission_id) references public.result_submissions(school_id,id) on delete restrict,
  foreign key (school_id,student_id) references public.students(school_id,id) on delete restrict,
  foreign key (school_id,component_id) references public.assessment_components(school_id,id) on delete restrict
);
create index assessment_component_scores_student_idx
  on public.assessment_component_scores(school_id,student_id,result_submission_id);

-- 2. Immutable publication snapshots, audit entries, traits, and student codes.
create table public.result_master_lists (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  academic_session_id uuid not null,
  term_id uuid not null,
  class_arm_id uuid not null,
  version integer not null check (version > 0),
  status text not null check (status in ('approved','published')),
  snapshot jsonb not null,
  approved_by uuid not null references auth.users(id) on delete restrict,
  approved_at timestamptz not null default now(),
  published_by uuid references auth.users(id) on delete restrict,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  unique (school_id,id),
  unique (school_id,academic_session_id,term_id,class_arm_id,version),
  foreign key (school_id,academic_session_id) references public.academic_sessions(school_id,id) on delete restrict,
  foreign key (school_id,term_id) references public.terms(school_id,id) on delete restrict,
  foreign key (school_id,class_arm_id) references public.class_arms(school_id,id) on delete restrict,
  check ((status = 'approved' and published_at is null and published_by is null) or (status = 'published' and published_at is not null and published_by is not null))
);
create index result_master_lists_lookup_idx
  on public.result_master_lists(school_id,class_arm_id,academic_session_id,term_id,version desc);

create table public.student_result_codes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null,
  master_list_id uuid not null,
  student_id uuid not null,
  result_code text not null unique check (result_code ~ '^[A-F0-9]{32}$'),
  generated_by uuid not null references auth.users(id) on delete restrict,
  generated_at timestamptz not null default now(),
  unique (school_id,master_list_id,student_id),
  foreign key (school_id,master_list_id) references public.result_master_lists(school_id,id) on delete restrict,
  foreign key (school_id,student_id) references public.students(school_id,id) on delete restrict
);

create table public.student_result_traits (
  school_id uuid not null,
  master_list_id uuid not null,
  student_id uuid not null,
  trait_code text not null check (trait_code ~ '^[a-z][a-z0-9_]{1,39}$'),
  rating smallint not null check (rating between 1 and 5),
  teacher_comment text not null default '',
  principal_comment text not null default '',
  updated_by uuid not null references auth.users(id) on delete restrict,
  updated_at timestamptz not null default now(),
  primary key (school_id,master_list_id,student_id,trait_code),
  foreign key (school_id,master_list_id) references public.result_master_lists(school_id,id) on delete restrict,
  foreign key (school_id,student_id) references public.students(school_id,id) on delete restrict
);

create table public.result_workflow_audit (
  id bigint generated always as identity primary key,
  school_id uuid not null references public.schools(id) on delete cascade,
  result_submission_id uuid,
  master_list_id uuid,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null check (action in ('score_changed','submitted','returned','approved','master_list_approved','published','code_regenerated')),
  previous_value jsonb,
  new_value jsonb,
  reason text not null default '',
  created_at timestamptz not null default now(),
  foreign key (school_id,result_submission_id) references public.result_submissions(school_id,id) on delete restrict,
  foreign key (school_id,master_list_id) references public.result_master_lists(school_id,id) on delete restrict,
  check (result_submission_id is not null or master_list_id is not null)
);
create index result_workflow_audit_submission_idx
  on public.result_workflow_audit(school_id,result_submission_id,created_at desc);

create or replace function public.guard_result_submission_transition()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status is not distinct from old.status then return new; end if;
  if new.status='submitted' and old.status in ('draft','returned') and exists (
    select 1 from public.teacher_assignments ta join public.staff st on st.school_id=ta.school_id and st.id=ta.staff_id
    join public.assessment_schemes a on a.school_id=ta.school_id and a.id=new.assessment_scheme_id
    where ta.school_id=new.school_id and ta.id=new.teacher_assignment_id and ta.is_active and st.user_id=(select auth.uid())
      and a.class_arm_id=ta.class_arm_id and a.academic_session_id=ta.academic_session_id and a.term_id=new.term_id
      and exists (select 1 from public.assessment_components c where c.school_id=a.school_id and c.scheme_id=a.id)
      and not exists (
        select 1 from public.students s cross join public.assessment_components c
        where s.school_id=new.school_id and s.class_arm_id=ta.class_arm_id and s.status='active'
          and c.school_id=a.school_id and c.scheme_id=a.id
          and not exists (select 1 from public.assessment_component_scores sc where sc.school_id=new.school_id and sc.result_submission_id=new.id and sc.student_id=s.id and sc.component_id=c.id)
      )
  ) then return new; end if;
  if new.status='returned' and old.status='submitted' and public.has_school_permission(new.school_id,'results.review') then return new; end if;
  if new.status='approved' and old.status='submitted' and public.has_school_permission(new.school_id,'results.approve') then return new; end if;
  raise exception 'Result status transition is not permitted' using errcode='42501';
end $$;
create trigger result_submission_transition_guard before update of status on public.result_submissions
for each row execute function public.guard_result_submission_transition();

create or replace function public.audit_result_submission_transition()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status is distinct from old.status then
    insert into public.result_workflow_audit(school_id,result_submission_id,actor_id,action,previous_value,new_value,reason)
      values(new.school_id,new.id,(select auth.uid()),new.status,to_jsonb(old.status),to_jsonb(new.status),coalesce(new.review_note,''));
  end if;
  return new;
end $$;
create trigger result_submission_transition_audit after update of status on public.result_submissions
for each row execute function public.audit_result_submission_transition();
revoke all on function public.guard_result_submission_transition() from public,anon,authenticated;
revoke all on function public.audit_result_submission_transition() from public,anon,authenticated;

-- 3. Atomic payment reservation. The invoice row is locked before checking verified
-- and pending payments, so concurrent initializers cannot reserve more than the
-- remaining amount. A pending payment is released only after Paystack's verify API
-- returns an exact matching terminal failed/abandoned state; age alone never frees it.

create or replace function public.reserve_school_payment(
  p_school_id uuid,
  p_invoice_id uuid,
  p_user_id uuid,
  p_amount_kobo bigint
)
returns table(payment_id uuid, reference text, amount_kobo bigint, outstanding_before_kobo bigint)
language plpgsql security definer set search_path = '' as $$
declare
  v_invoice public.student_fee_invoices%rowtype;
  v_authorized boolean := false;
  v_paid bigint := 0;
  v_reserved bigint := 0;
  v_outstanding bigint := 0;
  v_payment_id uuid := gen_random_uuid();
  v_reference text := 'KSC-' || upper(replace(gen_random_uuid()::text,'-',''));
begin
  if p_user_id is null or p_amount_kobo is null or p_amount_kobo <= 0 then
    raise exception 'A positive payment amount and signed-in user are required' using errcode = '22023';
  end if;

  select i.* into v_invoice
    from public.student_fee_invoices i
    where i.school_id = p_school_id and i.id = p_invoice_id
    for update;
  if not found or v_invoice.status = 'void' then
    raise exception 'Invoice is not payable' using errcode = 'P0002';
  end if;

  select exists (
    select 1 from public.students s
    where s.school_id = p_school_id and s.id = v_invoice.student_id and s.user_id = p_user_id
  ) or exists (
    select 1
    from public.school_memberships sm
    join public.roles r on r.id = sm.role_id
    join public.school_role_permissions rp on rp.school_id = sm.school_id and rp.role_id = sm.role_id
    where sm.school_id = p_school_id and sm.user_id = p_user_id and sm.status = 'active'
      and r.role_key <> 'platform_super_admin' and rp.permission_key = 'finance.manage' and rp.allowed
  ) into v_authorized;
  if not v_authorized then
    raise exception 'Not permitted to pay this school invoice' using errcode = '42501';
  end if;

  select coalesce(sum(p.amount_kobo),0) into v_paid
    from public.fee_payments p
    where p.school_id = p_school_id and p.invoice_id = p_invoice_id and p.status = 'verified';
  select coalesce(sum(p.amount_kobo),0) into v_reserved
    from public.fee_payments p
    where p.school_id = p_school_id and p.invoice_id = p_invoice_id and p.status = 'pending';
  v_outstanding := v_invoice.amount_due_kobo - v_paid - v_reserved;
  if v_outstanding <= 0 or p_amount_kobo > v_outstanding then
    raise exception 'Payment amount exceeds the available invoice balance' using errcode = '23514';
  end if;

  insert into public.fee_payments(id,school_id,invoice_id,student_id,reference,amount_kobo,currency,status)
  values (v_payment_id,p_school_id,p_invoice_id,v_invoice.student_id,v_reference,p_amount_kobo,'NGN','pending');
  return query select v_payment_id,v_reference,p_amount_kobo,v_outstanding;
end;
$$;
revoke all on function public.reserve_school_payment(uuid,uuid,uuid,bigint) from public, anon, authenticated;
grant execute on function public.reserve_school_payment(uuid,uuid,uuid,bigint) to service_role;

-- RLS policies for new result records. Workflow writes are intended to go through
-- permission-checked server functions; policies keep reads within each school.
alter table public.assessment_schemes enable row level security;
alter table public.assessment_components enable row level security;
alter table public.assessment_component_scores enable row level security;
alter table public.result_master_lists enable row level security;
alter table public.student_result_codes enable row level security;
alter table public.student_result_traits enable row level security;
alter table public.result_workflow_audit enable row level security;

create policy assessment_schemes_school_read on public.assessment_schemes for select to authenticated
using (public.has_school_permission(school_id,'academics.read') or public.has_school_permission(school_id,'academics.manage') or exists (
  select 1 from public.teacher_assignments ta join public.staff st on st.school_id = ta.school_id and st.id = ta.staff_id
  where ta.school_id = assessment_schemes.school_id and ta.class_arm_id = assessment_schemes.class_arm_id
    and ta.academic_session_id = assessment_schemes.academic_session_id and ta.is_active and st.user_id = (select auth.uid())
));
create policy assessment_schemes_school_manage on public.assessment_schemes for all to authenticated
using (public.has_school_permission(school_id,'academics.manage')) with check (public.has_school_permission(school_id,'academics.manage'));
create policy assessment_components_school_read on public.assessment_components for select to authenticated
using (exists (select 1 from public.assessment_schemes s where s.school_id = assessment_components.school_id and s.id = assessment_components.scheme_id));
create policy assessment_components_school_manage on public.assessment_components for all to authenticated
using (public.has_school_permission(school_id,'academics.manage')) with check (public.has_school_permission(school_id,'academics.manage'));
create policy assessment_scores_teacher_read on public.assessment_component_scores for select to authenticated
using (public.has_school_permission(school_id,'results.review') or public.has_school_permission(school_id,'results.approve') or exists (
  select 1 from public.result_submissions r join public.teacher_assignments ta on ta.school_id = r.school_id and ta.id = r.teacher_assignment_id
  join public.staff st on st.school_id = ta.school_id and st.id = ta.staff_id
  where r.school_id = assessment_component_scores.school_id and r.id = assessment_component_scores.result_submission_id
    and ta.is_active and st.user_id = (select auth.uid())
));
-- No direct INSERT/UPDATE/DELETE policy is added for component scores. Writes go
-- through save_assessment_component_score below, which validates scope and maxima.
create policy result_master_lists_management_read on public.result_master_lists for select to authenticated
using (public.has_school_permission(school_id,'results.review') or public.has_school_permission(school_id,'results.approve') or public.has_school_permission(school_id,'results.publish'));
create policy result_codes_publish_read on public.student_result_codes for select to authenticated
using (public.has_school_permission(school_id,'results.publish'));
create policy result_traits_management_read on public.student_result_traits for select to authenticated
using (public.has_school_permission(school_id,'results.review') or public.has_school_permission(school_id,'results.approve') or public.has_school_permission(school_id,'results.publish'));
create policy result_audit_management_read on public.result_workflow_audit for select to authenticated
using (public.has_school_permission(school_id,'results.review') or public.has_school_permission(school_id,'results.approve') or public.has_school_permission(school_id,'results.publish'));

grant select,insert,update on public.assessment_schemes,public.assessment_components to authenticated;
grant select on public.assessment_component_scores,public.result_master_lists,public.student_result_codes,public.student_result_traits,public.result_workflow_audit to authenticated;
grant all on public.assessment_schemes,public.assessment_components,public.assessment_component_scores,public.result_master_lists,public.student_result_codes,public.student_result_traits,public.result_workflow_audit to service_role;

-- 4. Permission-checked teacher score entry and review transitions.
create or replace function public.save_assessment_component_score(
  p_school_id uuid,p_submission_id uuid,p_student_id uuid,p_component_id uuid,p_score numeric
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_submission public.result_submissions%rowtype;
  v_component public.assessment_components%rowtype;
  v_old numeric;
begin
  select r.* into v_submission from public.result_submissions r
    where r.school_id=p_school_id and r.id=p_submission_id for update;
  if not found or v_submission.status not in ('draft','returned') then
    raise exception 'This result submission is not open for teacher editing' using errcode='42501';
  end if;
  if not exists (
    select 1 from public.teacher_assignments ta join public.staff st on st.school_id=ta.school_id and st.id=ta.staff_id
    where ta.school_id=p_school_id and ta.id=v_submission.teacher_assignment_id and ta.is_active
      and st.user_id=(select auth.uid()) and st.is_teacher and st.employment_status='active'
  ) then raise exception 'Teacher is not assigned to this result' using errcode='42501'; end if;
  if not exists (
    select 1 from public.teacher_assignments ta join public.assessment_schemes a
      on a.school_id=ta.school_id and a.class_arm_id=ta.class_arm_id and a.academic_session_id=ta.academic_session_id
    where ta.school_id=p_school_id and ta.id=v_submission.teacher_assignment_id and a.id=v_submission.assessment_scheme_id and a.term_id=v_submission.term_id
  ) then raise exception 'Assessment scheme does not match the assigned class, session and term' using errcode='23514'; end if;
  if not exists (
    select 1 from public.students s join public.teacher_assignments ta on ta.school_id=s.school_id and ta.class_arm_id=s.class_arm_id
    where s.school_id=p_school_id and s.id=p_student_id and s.status='active' and ta.id=v_submission.teacher_assignment_id
  ) then raise exception 'Student is outside the assigned class arm' using errcode='42501'; end if;
  select c.* into v_component from public.assessment_components c
    where c.school_id=p_school_id and c.id=p_component_id and c.scheme_id=v_submission.assessment_scheme_id;
  if not found or p_score is null or p_score < 0 or p_score > v_component.maximum_score then
    raise exception 'Score is outside the configured component maximum' using errcode='23514';
  end if;
  select s.score into v_old from public.assessment_component_scores s
    where s.school_id=p_school_id and s.result_submission_id=p_submission_id and s.student_id=p_student_id and s.component_id=p_component_id;
  insert into public.assessment_component_scores(school_id,result_submission_id,student_id,component_id,score,updated_by)
    values (p_school_id,p_submission_id,p_student_id,p_component_id,p_score,(select auth.uid()))
    on conflict (school_id,result_submission_id,student_id,component_id)
    do update set score=excluded.score,updated_by=excluded.updated_by,updated_at=now();
  insert into public.result_workflow_audit(school_id,result_submission_id,actor_id,action,previous_value,new_value)
    values (p_school_id,p_submission_id,(select auth.uid()),'score_changed',to_jsonb(v_old),to_jsonb(p_score));
end $$;

create or replace function public.submit_result_submission(p_school_id uuid,p_submission_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_submission public.result_submissions%rowtype;
begin
  select r.* into v_submission from public.result_submissions r
    where r.school_id=p_school_id and r.id=p_submission_id for update;
  if not found or v_submission.status not in ('draft','returned') then raise exception 'Submission cannot be submitted from its current state' using errcode='42501'; end if;
  if not exists (
    select 1 from public.teacher_assignments ta join public.staff st on st.school_id=ta.school_id and st.id=ta.staff_id
    where ta.school_id=p_school_id and ta.id=v_submission.teacher_assignment_id and ta.is_active and st.user_id=(select auth.uid())
  ) then raise exception 'Teacher is not assigned to this submission' using errcode='42501'; end if;
  if not exists (
    select 1 from public.teacher_assignments ta join public.assessment_schemes a
      on a.school_id=ta.school_id and a.class_arm_id=ta.class_arm_id and a.academic_session_id=ta.academic_session_id
    where ta.school_id=p_school_id and ta.id=v_submission.teacher_assignment_id and a.id=v_submission.assessment_scheme_id and a.term_id=v_submission.term_id
  ) then raise exception 'Assessment scheme does not match the assigned class, session and term' using errcode='23514'; end if;
  if v_submission.assessment_scheme_id is null or not exists (select 1 from public.assessment_components c where c.school_id=p_school_id and c.scheme_id=v_submission.assessment_scheme_id) then
    raise exception 'Assessment components are not configured' using errcode='23514';
  end if;
  if exists (
    select 1 from public.teacher_assignments ta
    join public.students st on st.school_id=ta.school_id and st.class_arm_id=ta.class_arm_id and st.status='active'
    cross join public.assessment_components c
    where ta.school_id=p_school_id and ta.id=v_submission.teacher_assignment_id and c.school_id=p_school_id and c.scheme_id=v_submission.assessment_scheme_id
      and not exists (select 1 from public.assessment_component_scores sc where sc.school_id=p_school_id and sc.result_submission_id=p_submission_id and sc.student_id=st.id and sc.component_id=c.id)
  ) then raise exception 'Every active student needs every configured component score' using errcode='23514'; end if;
  update public.result_submissions set status='submitted',submitted_at=now(),updated_at=now() where school_id=p_school_id and id=p_submission_id;
end $$;

create or replace function public.review_result_submission(p_school_id uuid,p_submission_id uuid,p_action text,p_reason text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare v_submission public.result_submissions%rowtype; v_next text;
begin
  if p_action not in ('return','approve') then raise exception 'Unsupported review action' using errcode='22023'; end if;
  select r.* into v_submission from public.result_submissions r where r.school_id=p_school_id and r.id=p_submission_id for update;
  if not found or v_submission.status<>'submitted' then raise exception 'Only submitted results can be reviewed' using errcode='23514'; end if;
  if p_action='return' and not public.has_school_permission(p_school_id,'results.review') then raise exception 'Review permission required' using errcode='42501'; end if;
  if p_action='approve' and not public.has_school_permission(p_school_id,'results.approve') then raise exception 'Approval permission required' using errcode='42501'; end if;
  v_next := case when p_action='return' then 'returned' else 'approved' end;
  update public.result_submissions set status=v_next,reviewed_by=(select auth.uid()),reviewed_at=now(),review_note=coalesce(p_reason,''),updated_at=now()
    where school_id=p_school_id and id=p_submission_id;
end $$;

-- 5. Server-side Master List compilation and publication. The snapshot retains the
-- source IDs and component rows; students receive only their own snapshot entry.
create or replace function public.approve_result_master_list(
  p_school_id uuid,p_session_id uuid,p_term_id uuid,p_class_arm_id uuid
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_snapshot jsonb; v_version integer; v_id uuid := gen_random_uuid();
begin
  if not public.has_school_permission(p_school_id,'results.approve') then raise exception 'Master List approval permission required' using errcode='42501'; end if;
  perform 1 from public.class_arms ca where ca.school_id=p_school_id and ca.id=p_class_arm_id for update;
  if not found then raise exception 'Class arm was not found in this school' using errcode='P0002'; end if;
  if not exists (select 1 from public.students s where s.school_id=p_school_id and s.class_arm_id=p_class_arm_id and s.status='active') then raise exception 'Class arm has no active students' using errcode='23514'; end if;
  if exists (
    select 1 from public.teacher_assignments ta
    where ta.school_id=p_school_id and ta.academic_session_id=p_session_id and ta.class_arm_id=p_class_arm_id and ta.is_active
      and (not exists (select 1 from public.result_submissions r where r.school_id=p_school_id and r.teacher_assignment_id=ta.id and r.term_id=p_term_id and r.status='approved')
        or exists (
          select 1 from public.students s cross join public.assessment_components c
          join public.result_submissions r on r.school_id=c.school_id and r.assessment_scheme_id=c.scheme_id and r.teacher_assignment_id=ta.id and r.term_id=p_term_id
          where s.school_id=p_school_id and s.class_arm_id=p_class_arm_id and s.status='active' and c.school_id=p_school_id
            and not exists (select 1 from public.assessment_component_scores sc where sc.school_id=p_school_id and sc.result_submission_id=r.id and sc.student_id=s.id and sc.component_id=c.id)
        ))
  ) then raise exception 'Master List has unapproved or incomplete subject results' using errcode='23514'; end if;
  select coalesce(max(m.version),0)+1 into v_version from public.result_master_lists m
    where m.school_id=p_school_id and m.academic_session_id=p_session_id and m.term_id=p_term_id and m.class_arm_id=p_class_arm_id;
  select jsonb_build_object('students',coalesce(jsonb_agg(jsonb_build_object(
    'student_id',s.id,'full_name',s.full_name,'registration_number',s.registration_number,
    'subjects',(select coalesce(jsonb_agg(jsonb_build_object('submission_id',r.id,'subject_id',sub.id,'subject_name',sub.name,'teacher_assignment_id',ta.id,
      'components',(select coalesce(jsonb_agg(jsonb_build_object('component_id',c.id,'code',c.code,'name',c.name,'maximum_score',c.maximum_score,'score',sc.score) order by c.sort_order),'[]'::jsonb)
        from public.assessment_components c join public.assessment_component_scores sc on sc.school_id=c.school_id and sc.component_id=c.id and sc.result_submission_id=r.id and sc.student_id=s.id
        where c.school_id=p_school_id and c.scheme_id=r.assessment_scheme_id)) order by sub.name),'[]'::jsonb)
      from public.teacher_assignments ta join public.subjects sub on sub.school_id=ta.school_id and sub.id=ta.subject_id
      join public.result_submissions r on r.school_id=ta.school_id and r.teacher_assignment_id=ta.id and r.term_id=p_term_id and r.status='approved'
      where ta.school_id=p_school_id and ta.class_arm_id=p_class_arm_id and ta.academic_session_id=p_session_id and ta.is_active)
    ) order by lower(s.full_name)),'[]'::jsonb)) into v_snapshot
    from public.students s where s.school_id=p_school_id and s.class_arm_id=p_class_arm_id and s.status='active';
  insert into public.result_master_lists(id,school_id,academic_session_id,term_id,class_arm_id,version,status,snapshot,approved_by)
    values(v_id,p_school_id,p_session_id,p_term_id,p_class_arm_id,v_version,'approved',v_snapshot,(select auth.uid()));
  insert into public.result_workflow_audit(school_id,master_list_id,actor_id,action,new_value)
    values(p_school_id,v_id,(select auth.uid()),'master_list_approved',jsonb_build_object('version',v_version));
  return v_id;
end $$;

create or replace function public.publish_result_master_list(p_school_id uuid,p_master_list_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_list public.result_master_lists%rowtype; v_codes jsonb;
begin
  if not public.has_school_permission(p_school_id,'results.publish') then raise exception 'Publication permission required' using errcode='42501'; end if;
  select m.* into v_list from public.result_master_lists m where m.school_id=p_school_id and m.id=p_master_list_id for update;
  if not found or v_list.status<>'approved' then raise exception 'Only an approved Master List can be published' using errcode='23514'; end if;
  update public.result_master_lists set status='published',published_by=(select auth.uid()),published_at=now() where school_id=p_school_id and id=p_master_list_id;
  insert into public.student_result_codes(school_id,master_list_id,student_id,result_code,generated_by)
    select p_school_id,p_master_list_id,(student->>'student_id')::uuid,upper(replace(gen_random_uuid()::text,'-','')),(select auth.uid())
    from jsonb_array_elements(v_list.snapshot->'students') student
    on conflict (school_id,master_list_id,student_id) do nothing;
  select coalesce(jsonb_agg(jsonb_build_object('student_id',c.student_id,'result_code',c.result_code) order by c.student_id),'[]'::jsonb) into v_codes
    from public.student_result_codes c where c.school_id=p_school_id and c.master_list_id=p_master_list_id;
  insert into public.result_workflow_audit(school_id,master_list_id,actor_id,action,new_value)
    values(p_school_id,p_master_list_id,(select auth.uid()),'published',jsonb_build_object('codes_generated',jsonb_array_length(v_codes)));
  return v_codes;
end $$;

create or replace function public.get_my_published_result(p_school_id uuid,p_session_id uuid,p_term_id uuid,p_result_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_student_id uuid; v_master_id uuid; v_student_result jsonb;
begin
  select s.id into v_student_id from public.students s
    where s.school_id=p_school_id and s.user_id=(select auth.uid()) and s.status='active';
  if v_student_id is null then raise exception 'Student account is not linked to an active school record' using errcode='42501'; end if;
  select c.master_list_id into v_master_id
    from public.student_result_codes c join public.result_master_lists m on m.school_id=c.school_id and m.id=c.master_list_id
    where c.school_id=p_school_id and c.student_id=v_student_id and c.result_code=upper(trim(p_result_code))
      and m.academic_session_id=p_session_id and m.term_id=p_term_id and m.status='published';
  if v_master_id is null then raise exception 'Result code is invalid for this student or publication' using errcode='42501'; end if;
  select student into v_student_result from public.result_master_lists m,
    lateral jsonb_array_elements(m.snapshot->'students') student
    where m.school_id=p_school_id and m.id=v_master_id and student->>'student_id'=v_student_id::text;
  return jsonb_build_object('student_result',coalesce(v_student_result,'{}'::jsonb),'traits',coalesce((
    select jsonb_agg(jsonb_build_object('trait_code',t.trait_code,'rating',t.rating,'teacher_comment',t.teacher_comment,'principal_comment',t.principal_comment) order by t.trait_code)
    from public.student_result_traits t where t.school_id=p_school_id and t.master_list_id=v_master_id and t.student_id=v_student_id
  ),'[]'::jsonb));
end $$;

create or replace function public.set_result_trait(
  p_school_id uuid,p_master_list_id uuid,p_student_id uuid,p_trait_code text,p_rating integer,p_teacher_comment text default '',p_principal_comment text default ''
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_school_permission(p_school_id,'results.approve') then raise exception 'Result assessment permission required' using errcode='42501'; end if;
  if p_trait_code !~ '^[a-z][a-z0-9_]{1,39}$' or p_rating not between 1 and 5 then raise exception 'Trait code or rating is invalid' using errcode='23514'; end if;
  if not exists (select 1 from public.result_master_lists m where m.school_id=p_school_id and m.id=p_master_list_id and m.status='approved') then
    raise exception 'Traits can only be set before publication on an approved Master List' using errcode='42501';
  end if;
  if not exists (select 1 from public.students s join public.result_master_lists m on m.school_id=s.school_id and m.class_arm_id=s.class_arm_id where s.school_id=p_school_id and s.id=p_student_id and m.id=p_master_list_id) then
    raise exception 'Student is outside the selected Master List' using errcode='42501';
  end if;
  insert into public.student_result_traits(school_id,master_list_id,student_id,trait_code,rating,teacher_comment,principal_comment,updated_by)
    values(p_school_id,p_master_list_id,p_student_id,p_trait_code,p_rating::smallint,coalesce(p_teacher_comment,''),coalesce(p_principal_comment,''),(select auth.uid()))
    on conflict (school_id,master_list_id,student_id,trait_code) do update set rating=excluded.rating,teacher_comment=excluded.teacher_comment,principal_comment=excluded.principal_comment,updated_by=excluded.updated_by,updated_at=now();
end $$;

revoke all on function public.save_assessment_component_score(uuid,uuid,uuid,uuid,numeric) from public,anon;
revoke all on function public.submit_result_submission(uuid,uuid) from public,anon;
revoke all on function public.review_result_submission(uuid,uuid,text,text) from public,anon;
revoke all on function public.approve_result_master_list(uuid,uuid,uuid,uuid) from public,anon;
revoke all on function public.publish_result_master_list(uuid,uuid) from public,anon;
revoke all on function public.get_my_published_result(uuid,uuid,uuid,text) from public,anon;
revoke all on function public.set_result_trait(uuid,uuid,uuid,text,integer,text,text) from public,anon;
grant execute on function public.save_assessment_component_score(uuid,uuid,uuid,uuid,numeric) to authenticated;
grant execute on function public.submit_result_submission(uuid,uuid) to authenticated;
grant execute on function public.review_result_submission(uuid,uuid,text,text) to authenticated;
grant execute on function public.approve_result_master_list(uuid,uuid,uuid,uuid) to authenticated;
grant execute on function public.publish_result_master_list(uuid,uuid) to authenticated;
grant execute on function public.get_my_published_result(uuid,uuid,uuid,text) to authenticated;
grant execute on function public.set_result_trait(uuid,uuid,uuid,text,integer,text,text) to authenticated;
