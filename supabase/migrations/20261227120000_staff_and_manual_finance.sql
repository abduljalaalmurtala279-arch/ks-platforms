-- Additive KS workflow support. Existing school records, balances and receipts remain intact.

alter table public.staff add column if not exists login_username text;
alter table public.staff add column if not exists phone_number text;
create unique index if not exists staff_school_login_username_unique
  on public.staff (school_id, lower(login_username)) where login_username is not null;

-- Keep old management/principal accounts working while sharing proprietor grants.
create or replace function public.has_school_permission(p_school_id uuid, p_permission_key text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.school_memberships m
    join public.roles r on r.id=m.role_id
    join public.school_role_permissions rp on rp.school_id=m.school_id
    join public.roles grant_role on grant_role.id=rp.role_id
    where m.school_id=p_school_id and m.user_id=(select auth.uid()) and m.status='active'
      and rp.permission_key=p_permission_key and rp.allowed
      and (grant_role.id=m.role_id or (r.role_key in ('school_proprietor','management','principal') and grant_role.role_key in ('school_proprietor','management','principal')))
  )
$$;

-- Consolidate legacy management/principal memberships under the proprietor role.
-- The permission function above continues to honor existing grants from all three legacy roles.
update public.school_memberships m
set role_id = proprietor.id
from public.roles old_role, public.roles proprietor
where m.role_id=old_role.id and old_role.role_key in ('management','principal')
  and proprietor.role_key='school_proprietor';

-- Manual cash/bank entries use the same verified-payment triggers as Paystack.
alter table public.fee_payments drop constraint if exists fee_payments_provider_check;
alter table public.fee_payments add constraint fee_payments_provider_check check (provider in ('paystack','manual'));
alter table public.fee_payments add column if not exists payment_method text not null default 'paystack'
  check (payment_method in ('paystack','cash','bank_transfer','scholarship'));
alter table public.fee_payments add column if not exists note text;

create or replace function public.record_manual_fee_payment(
  p_school_id uuid, p_invoice_id uuid, p_amount_kobo bigint, p_method text,
  p_reference text default null, p_note text default null
) returns table(payment_id uuid, receipt_number text)
language plpgsql security definer set search_path = '' as $$
declare v_invoice public.student_fee_invoices%rowtype; v_payment_id uuid; v_reference text;
begin
  if (select auth.uid()) is null or not public.has_school_permission(p_school_id,'finance.manage') then
    raise exception 'Finance management permission required' using errcode='42501';
  end if;
  if p_amount_kobo is null or p_amount_kobo<=0 or p_method not in ('cash','bank_transfer','scholarship') then
    raise exception 'Enter a positive amount and a supported manual payment method' using errcode='22023';
  end if;
  select * into v_invoice from public.student_fee_invoices i
    where i.school_id=p_school_id and i.id=p_invoice_id for update;
  if not found or v_invoice.status='void' then raise exception 'Invoice is unavailable' using errcode='P0002'; end if;
  if p_amount_kobo > v_invoice.amount_due_kobo-v_invoice.amount_paid_kobo then
    raise exception 'Payment exceeds the outstanding invoice balance' using errcode='22023';
  end if;
  if exists(select 1 from public.fee_payments p where p.school_id=p_school_id and p.invoice_id=p_invoice_id and p.status='pending') then
    raise exception 'A Paystack payment is still pending; confirm it before recording a manual payment' using errcode='55000';
  end if;
  v_reference := coalesce(nullif(trim(p_reference),''),'MAN-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,16)));
  insert into public.fee_payments(school_id,invoice_id,student_id,provider,reference,amount_kobo,currency,status,verified_at,payment_method,note)
  values(p_school_id,p_invoice_id,v_invoice.student_id,'manual',v_reference,p_amount_kobo,'NGN','pending',null,p_method,nullif(trim(p_note),''))
  returning id into v_payment_id;
  -- The existing reconciliation and receipt triggers run on this verified transition.
  update public.fee_payments set status='verified',verified_at=now() where id=v_payment_id and school_id=p_school_id;
  return query select v_payment_id,r.receipt_number from public.receipts r where r.school_id=p_school_id and r.payment_id=v_payment_id;
end $$;
revoke all on function public.record_manual_fee_payment(uuid,uuid,bigint,text,text,text) from public,anon;
grant execute on function public.record_manual_fee_payment(uuid,uuid,bigint,text,text,text) to authenticated;

-- Range and pathway fee setup. Class boundaries come from school-owned sort_order;
-- pathway filtering applies only to senior classes (SS1-SS3). Duplicate schedules are safe.
create or replace function public.issue_school_fee_range(
  p_school_id uuid,p_fee_name text,p_amount_kobo bigint,p_session_id uuid,p_term_id uuid,
  p_start_class_id uuid,p_end_class_id uuid,p_pathway text default 'all',p_due_on date default null
) returns integer language plpgsql security definer set search_path = '' as $$
declare v_start integer; v_end integer; v_created integer; v_fee_label text;
begin
  if (select auth.uid()) is null or not public.has_school_permission(p_school_id,'finance.manage') then
    raise exception 'Finance management permission required' using errcode='42501';
  end if;
  if p_amount_kobo is null or p_amount_kobo<=0 or length(trim(coalesce(p_fee_name,''))) not between 2 and 160
     or p_pathway not in ('all','science','arts','commerce') then
    raise exception 'Fee name, amount or pathway is invalid' using errcode='22023';
  end if;
  select c.sort_order into v_start from public.classes c where c.school_id=p_school_id and c.id=p_start_class_id;
  select c.sort_order into v_end from public.classes c where c.school_id=p_school_id and c.id=p_end_class_id;
  if v_start is null or v_end is null or v_start>v_end then raise exception 'Choose a valid class range' using errcode='22023'; end if;
  if not exists(select 1 from public.terms t where t.school_id=p_school_id and t.id=p_term_id and t.academic_session_id=p_session_id) then
    raise exception 'Session and term do not belong to this school' using errcode='23503';
  end if;
  v_fee_label := trim(p_fee_name) || case when p_pathway='all' then '' else ' · '||initcap(p_pathway) end;
  if exists (
    select 1 from public.fee_items f
    join public.class_arms ca on ca.school_id=f.school_id and ca.id=f.class_arm_id
    join public.classes c on c.school_id=ca.school_id and c.id=ca.class_id
    where f.school_id=p_school_id and f.academic_session_id=p_session_id and f.term_id=p_term_id
      and lower(trim(f.name))=lower(trim(v_fee_label)) and f.amount_kobo<>p_amount_kobo
      and c.sort_order between v_start and v_end
  ) then raise exception 'A matching fee schedule already exists with a different amount' using errcode='23514'; end if;
  with eligible as (
    select s.id student_id,ca.id class_arm_id from public.students s
    join public.class_arms ca on ca.school_id=s.school_id and ca.id=s.class_arm_id
    join public.classes c on c.school_id=ca.school_id and c.id=ca.class_id
    where s.school_id=p_school_id and s.academic_session_id=p_session_id and s.status='active'
      and c.sort_order between v_start and v_end
      and (p_pathway='all' or c.sort_order not in (select sort_order from public.classes where school_id=p_school_id and name in ('SS1','SS2','SS3')) or s.pathway::text=p_pathway)
  ), schedules as (
    insert into public.fee_items(school_id,name,amount_kobo,academic_session_id,term_id,class_arm_id,is_active)
    select p_school_id,v_fee_label,p_amount_kobo,p_session_id,p_term_id,e.class_arm_id,true from (select distinct class_arm_id from eligible) e
    on conflict do nothing returning id,class_arm_id
  ), matched as (
    select s.id,s.class_arm_id from schedules s
    union all
    select f.id,f.class_arm_id from public.fee_items f
    join (select distinct class_arm_id from eligible) e on e.class_arm_id=f.class_arm_id
    where f.school_id=p_school_id and f.academic_session_id=p_session_id and f.term_id=p_term_id and lower(trim(f.name))=lower(trim(v_fee_label)) and f.is_active
      and not exists(select 1 from schedules s where s.id=f.id)
  )
  insert into public.student_fee_invoices(school_id,student_id,academic_session_id,term_id,invoice_number,amount_due_kobo,currency,due_on,status,fee_item_id)
  select p_school_id,e.student_id,p_session_id,p_term_id,'KS-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)),p_amount_kobo,'NGN',p_due_on,'open',m.id
    from eligible e join matched m on m.class_arm_id=e.class_arm_id
  on conflict (school_id,fee_item_id,student_id) where fee_item_id is not null do nothing;
  get diagnostics v_created=row_count;
  return v_created;
end $$;
revoke all on function public.issue_school_fee_range(uuid,text,bigint,uuid,uuid,uuid,uuid,text,date) from public,anon;
grant execute on function public.issue_school_fee_range(uuid,text,bigint,uuid,uuid,uuid,uuid,text,date) to authenticated;

-- Teachers may register an active student only in a class arm assigned to their
-- own active teacher profile for the selected academic session.
drop policy if exists students_teacher_register_assigned on public.students;
create policy students_teacher_register_assigned on public.students for insert to authenticated
with check (
  status='active' and class_arm_id is not null and academic_session_id is not null
  and exists (
    select 1 from public.teacher_assignments ta join public.staff st on st.school_id=ta.school_id and st.id=ta.staff_id
    where ta.school_id=students.school_id and ta.class_arm_id=students.class_arm_id
      and ta.academic_session_id=students.academic_session_id and ta.is_active
      and st.user_id=(select auth.uid()) and st.is_teacher and st.employment_status='active'
  )
);
