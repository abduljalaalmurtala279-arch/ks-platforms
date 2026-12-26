-- Link generated student invoices to their fee schedule and create them atomically.
alter table public.student_fee_invoices add column fee_item_id uuid;
alter table public.student_fee_invoices
  add constraint student_fee_invoices_school_fee_item_fkey
  foreign key (school_id,fee_item_id) references public.fee_items(school_id,id) on delete restrict;
create unique index student_fee_invoices_fee_item_student_unique
  on public.student_fee_invoices(school_id,fee_item_id,student_id) where fee_item_id is not null;
create unique index fee_items_schedule_name_unique
  on public.fee_items(school_id,academic_session_id,term_id,class_arm_id,lower(trim(name)))
  where term_id is not null and class_arm_id is not null;

create or replace function public.issue_class_fee_invoices(
  p_school_id uuid,p_fee_name text,p_amount_kobo bigint,p_session_id uuid,p_term_id uuid,p_class_arm_id uuid,p_due_on date default null
) returns table(created_fee_item_id uuid,created_count integer)
language plpgsql security definer set search_path = '' as $$
declare v_fee_id uuid; v_created integer;
begin
  if (select auth.uid()) is null or not public.has_school_permission(p_school_id,'finance.manage') then
    raise exception 'Finance management permission required' using errcode='42501';
  end if;
  if p_amount_kobo is null or p_amount_kobo<=0 or length(trim(coalesce(p_fee_name,''))) not between 2 and 160 then
    raise exception 'Fee name and a positive kobo amount are required' using errcode='22023';
  end if;
  if not exists(select 1 from public.terms t where t.school_id=p_school_id and t.id=p_term_id and t.academic_session_id=p_session_id)
    or not exists(select 1 from public.class_arms ca where ca.school_id=p_school_id and ca.id=p_class_arm_id) then
    raise exception 'Session, term or class arm does not belong to this school' using errcode='23503';
  end if;
  if not exists(select 1 from public.students s where s.school_id=p_school_id and s.class_arm_id=p_class_arm_id and s.academic_session_id=p_session_id and s.status='active') then
    raise exception 'No active students are registered in this class arm for the selected session' using errcode='23514';
  end if;
  insert into public.fee_items(school_id,name,amount_kobo,academic_session_id,term_id,class_arm_id,is_active)
  values(p_school_id,trim(p_fee_name),p_amount_kobo,p_session_id,p_term_id,p_class_arm_id,true)
  on conflict do nothing;
  select f.id into v_fee_id from public.fee_items f where f.school_id=p_school_id and f.academic_session_id=p_session_id
    and f.term_id=p_term_id and f.class_arm_id=p_class_arm_id and lower(trim(f.name))=lower(trim(p_fee_name)) and f.is_active
  order by f.created_at desc limit 1;
  if v_fee_id is null then raise exception 'Could not create or find the fee schedule' using errcode='P0001'; end if;
  insert into public.student_fee_invoices(school_id,student_id,academic_session_id,term_id,invoice_number,amount_due_kobo,currency,due_on,status,fee_item_id)
  select p_school_id,s.id,p_session_id,p_term_id,'KS-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)),p_amount_kobo,'NGN',p_due_on,'open',v_fee_id
  from public.students s where s.school_id=p_school_id and s.class_arm_id=p_class_arm_id and s.academic_session_id=p_session_id and s.status='active'
  on conflict (school_id,fee_item_id,student_id) where fee_item_id is not null do nothing;
  get diagnostics v_created=row_count;
  return query select v_fee_id,v_created;
end $$;
revoke all on function public.issue_class_fee_invoices(uuid,text,bigint,uuid,uuid,uuid,date) from public,anon;
grant execute on function public.issue_class_fee_invoices(uuid,text,bigint,uuid,uuid,uuid,date) to authenticated;
;
