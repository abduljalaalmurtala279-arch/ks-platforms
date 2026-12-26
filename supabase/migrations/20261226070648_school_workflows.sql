-- Additive completion of school results, learning content, and payment totals.

alter table public.student_fee_invoices
  add column amount_paid_kobo bigint not null default 0 check (amount_paid_kobo >= 0);

alter table public.result_submissions
  add column term_id uuid;
alter table public.result_submissions
  add constraint result_submissions_school_term_fkey
  foreign key (school_id,term_id) references public.terms(school_id,id) on delete restrict;
alter table public.result_submissions drop constraint result_submissions_teacher_assignment_id_key;
alter table public.result_submissions add constraint result_submissions_assignment_term_key unique (teacher_assignment_id,term_id);

create or replace function public.reconcile_verified_school_payment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  paid bigint;
begin
  if new.status = 'verified' and old.status is distinct from 'verified' then
    select coalesce(sum(p.amount_kobo),0) into paid from public.fee_payments p
      where p.school_id = new.school_id and p.invoice_id = new.invoice_id and p.status = 'verified';
    if paid > (select i.amount_due_kobo from public.student_fee_invoices i where i.school_id = new.school_id and i.id = new.invoice_id) then
      raise exception 'Verified payments exceed the invoice balance' using errcode = '23514';
    end if;
    update public.student_fee_invoices set amount_paid_kobo = paid,
      status = case when paid = 0 then 'open' when paid >= amount_due_kobo then 'paid' else 'part_paid' end
      where school_id = new.school_id and id = new.invoice_id;
  end if;
  return new;
end
$$;
create trigger fee_payment_reconcile after update of status on public.fee_payments
for each row execute function public.reconcile_verified_school_payment();
revoke all on function public.reconcile_verified_school_payment() from public, anon, authenticated;

create table public.school_assignments (
  id uuid primary key default gen_random_uuid(), school_id uuid not null references public.schools(id) on delete cascade,
  teacher_assignment_id uuid not null, title text not null check (length(trim(title)) between 2 and 180),
  instructions text not null default '', due_at timestamptz, created_at timestamptz not null default now(),
  unique (school_id,id),
  foreign key (school_id,teacher_assignment_id) references public.teacher_assignments(school_id,id) on delete cascade
);
create table public.announcements (
  id uuid primary key default gen_random_uuid(), school_id uuid not null references public.schools(id) on delete cascade,
  title text not null check (length(trim(title)) between 2 and 180), body text not null,
  audience text not null default 'all' check (audience in ('all','students','staff','class')),
  class_arm_id uuid, published_at timestamptz, created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (school_id,class_arm_id) references public.class_arms(school_id,id) on delete cascade
);
create table public.school_resources (
  id uuid primary key default gen_random_uuid(), school_id uuid not null references public.schools(id) on delete cascade,
  title text not null check (length(trim(title)) between 2 and 180), description text not null default '',
  class_arm_id uuid, object_path text not null, created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (school_id,class_arm_id) references public.class_arms(school_id,id) on delete cascade
);

alter table public.school_assignments enable row level security;
alter table public.announcements enable row level security;
alter table public.school_resources enable row level security;

create policy assignments_teacher_read on public.school_assignments for select to authenticated using (
  exists (select 1 from public.teacher_assignments ta join public.staff st on st.school_id = ta.school_id and st.id = ta.staff_id
    where ta.school_id = school_assignments.school_id and ta.id = school_assignments.teacher_assignment_id and st.user_id = (select auth.uid()) and ta.is_active)
  or exists (select 1 from public.teacher_assignments ta join public.students s on s.school_id = ta.school_id and s.class_arm_id = ta.class_arm_id
    where ta.school_id = school_assignments.school_id and ta.id = school_assignments.teacher_assignment_id and s.user_id = (select auth.uid()))
);
create policy assignments_teacher_manage on public.school_assignments for all to authenticated using (
  exists (select 1 from public.teacher_assignments ta join public.staff st on st.school_id = ta.school_id and st.id = ta.staff_id
    where ta.school_id = school_assignments.school_id and ta.id = school_assignments.teacher_assignment_id and st.user_id = (select auth.uid()) and ta.is_active)
) with check (
  exists (select 1 from public.teacher_assignments ta join public.staff st on st.school_id = ta.school_id and st.id = ta.staff_id
    where ta.school_id = school_assignments.school_id and ta.id = school_assignments.teacher_assignment_id and st.user_id = (select auth.uid()) and ta.is_active)
);
create policy announcements_read_published on public.announcements for select to authenticated using (
  published_at is not null and public.is_school_member(school_id)
);
create policy announcements_manage on public.announcements for all to authenticated using (public.has_school_permission(school_id,'announcements.manage')) with check (public.has_school_permission(school_id,'announcements.manage'));
create policy resources_school_read on public.school_resources for select to authenticated using (
  public.has_school_permission(school_id,'resources.read') or public.has_school_permission(school_id,'resources.manage') or exists (
    select 1 from public.teacher_assignments ta join public.students s on s.school_id = ta.school_id and s.class_arm_id = ta.class_arm_id
    where ta.school_id = school_resources.school_id and ta.class_arm_id = school_resources.class_arm_id and s.user_id = (select auth.uid()) and ta.is_active
  )
);
create policy resources_school_manage on public.school_resources for all to authenticated using (public.has_school_permission(school_id,'resources.manage')) with check (public.has_school_permission(school_id,'resources.manage'));

grant select, insert, update, delete on public.school_assignments to authenticated;
grant select, insert, update, delete on public.announcements to authenticated;
grant select, insert, update, delete on public.school_resources to authenticated;
grant all on public.school_assignments, public.announcements, public.school_resources to service_role;
