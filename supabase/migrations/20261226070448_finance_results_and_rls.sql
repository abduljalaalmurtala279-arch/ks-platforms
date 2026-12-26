-- School finance, Paystack verification records, receipts, and results.
-- A receipt is created only by the database transition to verified.

alter table public.terms add constraint terms_school_id_id_unique unique (school_id,id);
alter table public.teacher_assignments add constraint teacher_assignments_school_id_id_unique unique (school_id,id);

create table public.fee_items (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 160),
  amount_kobo bigint not null check (amount_kobo > 0),
  academic_session_id uuid not null,
  term_id uuid,
  class_arm_id uuid,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (school_id,id),
  foreign key (school_id,academic_session_id) references public.academic_sessions(school_id,id) on delete restrict,
  foreign key (school_id,term_id) references public.terms(school_id,id) on delete restrict,
  foreign key (school_id,class_arm_id) references public.class_arms(school_id,id) on delete restrict
);

create table public.student_fee_invoices (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid not null,
  academic_session_id uuid not null,
  term_id uuid,
  invoice_number text not null,
  amount_due_kobo bigint not null check (amount_due_kobo > 0),
  currency text not null default 'NGN' check (currency = 'NGN'),
  due_on date,
  status text not null default 'open' check (status in ('open','part_paid','paid','void')),
  created_at timestamptz not null default now(),
  unique (school_id,id), unique (school_id,invoice_number),
  foreign key (school_id,student_id) references public.students(school_id,id) on delete restrict,
  foreign key (school_id,academic_session_id) references public.academic_sessions(school_id,id) on delete restrict,
  foreign key (school_id,term_id) references public.terms(school_id,id) on delete restrict
);
create index student_fee_invoices_student_idx on public.student_fee_invoices(school_id,student_id,created_at desc);

create table public.school_payment_accounts (
  school_id uuid primary key references public.schools(id) on delete cascade,
  provider text not null default 'paystack' check (provider = 'paystack'),
  subaccount_code text not null unique check (subaccount_code like 'ACCT_%'),
  settlement_verified boolean not null default false,
  active boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.fee_payments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  invoice_id uuid not null,
  student_id uuid not null,
  provider text not null default 'paystack' check (provider = 'paystack'),
  reference text not null unique,
  amount_kobo bigint not null check (amount_kobo > 0),
  currency text not null default 'NGN' check (currency = 'NGN'),
  status text not null default 'pending' check (status in ('pending','verified','failed','reversed')),
  provider_transaction_id bigint unique,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  unique (school_id,id),
  foreign key (school_id,invoice_id) references public.student_fee_invoices(school_id,id) on delete restrict,
  foreign key (school_id,student_id) references public.students(school_id,id) on delete restrict
);
create index fee_payments_school_status_idx on public.fee_payments(school_id,status,created_at desc);

create table public.receipts (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  payment_id uuid not null unique,
  receipt_number text not null,
  issued_at timestamptz not null default now(),
  unique (school_id,receipt_number),
  foreign key (school_id,payment_id) references public.fee_payments(school_id,id) on delete restrict
);

create or replace function public.issue_receipt_after_verified_payment()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'verified' and old.status is distinct from 'verified' then
    insert into public.receipts(school_id,payment_id,receipt_number)
    values (new.school_id,new.id,'KS-' || upper(substr(replace(new.id::text,'-',''),1,12)))
    on conflict (payment_id) do nothing;
  end if;
  return new;
end
$$;
create trigger fee_payment_verified_receipt after update of status on public.fee_payments
for each row execute function public.issue_receipt_after_verified_payment();
revoke all on function public.issue_receipt_after_verified_payment() from public, anon, authenticated;

create table public.result_submissions (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  teacher_assignment_id uuid not null,
  status text not null default 'draft' check (status in ('draft','submitted','approved','published','returned')),
  submitted_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id,id), unique (teacher_assignment_id),
  foreign key (school_id,teacher_assignment_id) references public.teacher_assignments(school_id,id) on delete cascade
);

create table public.student_scores (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  result_submission_id uuid not null,
  student_id uuid not null,
  continuous_assessment numeric(5,2) not null default 0 check (continuous_assessment between 0 and 40),
  examination numeric(5,2) not null default 0 check (examination between 0 and 60),
  teacher_comment text,
  updated_at timestamptz not null default now(),
  unique (school_id,result_submission_id,student_id),
  foreign key (school_id,result_submission_id) references public.result_submissions(school_id,id) on delete cascade,
  foreign key (school_id,student_id) references public.students(school_id,id) on delete cascade
);

alter table public.fee_items enable row level security;
alter table public.student_fee_invoices enable row level security;
alter table public.school_payment_accounts enable row level security;
alter table public.fee_payments enable row level security;
alter table public.receipts enable row level security;
alter table public.result_submissions enable row level security;
alter table public.student_scores enable row level security;

create policy fee_items_school_read on public.fee_items for select to authenticated
using (public.has_school_permission(school_id,'finance.read') or public.has_school_permission(school_id,'finance.manage'));
create policy fee_items_school_manage on public.fee_items for all to authenticated
using (public.has_school_permission(school_id,'finance.manage')) with check (public.has_school_permission(school_id,'finance.manage'));

create policy invoices_school_or_student_read on public.student_fee_invoices for select to authenticated
using (public.has_school_permission(school_id,'finance.read') or public.has_school_permission(school_id,'finance.manage') or exists (
  select 1 from public.students s where s.school_id = student_fee_invoices.school_id and s.id = student_fee_invoices.student_id and s.user_id = (select auth.uid())
));
create policy invoices_school_manage on public.student_fee_invoices for all to authenticated
using (public.has_school_permission(school_id,'finance.manage')) with check (public.has_school_permission(school_id,'finance.manage'));

create policy payment_accounts_finance_read on public.school_payment_accounts for select to authenticated
using (public.has_school_permission(school_id,'finance.manage'));

create policy payments_school_or_student_read on public.fee_payments for select to authenticated
using (public.has_school_permission(school_id,'finance.read') or public.has_school_permission(school_id,'finance.manage') or exists (
  select 1 from public.students s where s.school_id = fee_payments.school_id and s.id = fee_payments.student_id and s.user_id = (select auth.uid())
));

create policy receipts_school_or_student_read on public.receipts for select to authenticated
using (public.has_school_permission(school_id,'finance.read') or public.has_school_permission(school_id,'finance.manage') or exists (
  select 1 from public.fee_payments p join public.students s on s.school_id = p.school_id and s.id = p.student_id
  where p.school_id = receipts.school_id and p.id = receipts.payment_id and s.user_id = (select auth.uid())
));

create policy results_assigned_teacher_read on public.result_submissions for select to authenticated
using (public.has_school_permission(school_id,'results.review') or public.has_school_permission(school_id,'results.approve') or public.has_school_permission(school_id,'results.publish') or exists (
  select 1 from public.teacher_assignments ta join public.staff st on st.school_id = ta.school_id and st.id = ta.staff_id
  where ta.school_id = result_submissions.school_id and ta.id = result_submissions.teacher_assignment_id and ta.is_active and st.user_id = (select auth.uid())
));
create policy results_teacher_create on public.result_submissions for insert to authenticated
with check (status = 'draft' and exists (
  select 1 from public.teacher_assignments ta join public.staff st on st.school_id = ta.school_id and st.id = ta.staff_id
  where ta.school_id = result_submissions.school_id and ta.id = result_submissions.teacher_assignment_id and ta.is_active and st.user_id = (select auth.uid())
));
create policy results_teacher_draft_update on public.result_submissions for update to authenticated
using (status in ('draft','returned') and exists (
  select 1 from public.teacher_assignments ta join public.staff st on st.school_id = ta.school_id and st.id = ta.staff_id
  where ta.school_id = result_submissions.school_id and ta.id = result_submissions.teacher_assignment_id and ta.is_active and st.user_id = (select auth.uid())
)) with check (status in ('draft','submitted','returned'));
create policy results_management_review on public.result_submissions for update to authenticated
using (public.has_school_permission(school_id,'results.review') or public.has_school_permission(school_id,'results.approve') or public.has_school_permission(school_id,'results.publish'))
with check (public.has_school_permission(school_id,'results.review') or public.has_school_permission(school_id,'results.approve') or public.has_school_permission(school_id,'results.publish'));

create policy scores_assigned_teacher_read on public.student_scores for select to authenticated
using (exists (select 1 from public.result_submissions r where r.school_id = student_scores.school_id and r.id = student_scores.result_submission_id and (r.status = 'published' or public.has_school_permission(r.school_id,'results.review') or exists (
  select 1 from public.teacher_assignments ta join public.staff st on st.school_id = ta.school_id and st.id = ta.staff_id where ta.school_id = r.school_id and ta.id = r.teacher_assignment_id and ta.is_active and st.user_id = (select auth.uid())
))));
create policy scores_assigned_teacher_insert on public.student_scores for insert to authenticated
with check (exists (select 1 from public.result_submissions r join public.teacher_assignments ta on ta.school_id = r.school_id and ta.id = r.teacher_assignment_id join public.staff st on st.school_id = ta.school_id and st.id = ta.staff_id join public.students s on s.school_id = student_scores.school_id and s.id = student_scores.student_id and s.class_arm_id = ta.class_arm_id where r.school_id = student_scores.school_id and r.id = student_scores.result_submission_id and r.status in ('draft','returned') and ta.is_active and st.user_id = (select auth.uid())));
create policy scores_assigned_teacher_update on public.student_scores for update to authenticated
using (exists (select 1 from public.result_submissions r join public.teacher_assignments ta on ta.school_id = r.school_id and ta.id = r.teacher_assignment_id join public.staff st on st.school_id = ta.school_id and st.id = ta.staff_id where r.school_id = student_scores.school_id and r.id = student_scores.result_submission_id and r.status in ('draft','returned') and ta.is_active and st.user_id = (select auth.uid())))
with check (exists (select 1 from public.result_submissions r join public.teacher_assignments ta on ta.school_id = r.school_id and ta.id = r.teacher_assignment_id join public.staff st on st.school_id = ta.school_id and st.id = ta.staff_id join public.students s on s.school_id = student_scores.school_id and s.id = student_scores.student_id and s.class_arm_id = ta.class_arm_id where r.school_id = student_scores.school_id and r.id = student_scores.result_submission_id and r.status in ('draft','returned') and ta.is_active and st.user_id = (select auth.uid())));
create policy scores_management_read on public.student_scores for select to authenticated
using (public.has_school_permission(school_id,'results.review') or public.has_school_permission(school_id,'results.approve') or public.has_school_permission(school_id,'results.publish'));

grant select, insert, update on public.fee_items to authenticated;
grant select, insert, update on public.student_fee_invoices to authenticated;
grant select on public.school_payment_accounts, public.fee_payments, public.receipts to authenticated;
grant select, insert, update on public.result_submissions, public.student_scores to authenticated;
grant all on public.school_payment_accounts, public.fee_payments, public.receipts to service_role;
grant all on public.student_fee_invoices to service_role;
grant all on public.result_submissions, public.student_scores to service_role;
