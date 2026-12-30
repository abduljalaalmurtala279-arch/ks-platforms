-- Additive fee-range revision: save a class schedule even when the class is
-- currently empty, then issue invoices for any active students already there.
-- Existing invoices/payments are untouched; the existing unique invoice key
-- keeps reruns idempotent.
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
  with eligible_class_arms as (
    select ca.id class_arm_id from public.class_arms ca
    join public.classes c on c.school_id=ca.school_id and c.id=ca.class_id
    where ca.school_id=p_school_id and c.sort_order between v_start and v_end
  ), eligible as (
    select s.id student_id,ca.id class_arm_id from public.students s
    join public.class_arms ca on ca.school_id=s.school_id and ca.id=s.class_arm_id
    join public.classes c on c.school_id=ca.school_id and c.id=ca.class_id
    where s.school_id=p_school_id and s.academic_session_id=p_session_id and s.status='active'
      and c.sort_order between v_start and v_end
      and (p_pathway='all' or c.sort_order not in (select sort_order from public.classes where school_id=p_school_id and name in ('SS1','SS2','SS3')) or s.pathway::text=p_pathway)
  ), schedules as (
    insert into public.fee_items(school_id,name,amount_kobo,academic_session_id,term_id,class_arm_id,is_active)
    select p_school_id,v_fee_label,p_amount_kobo,p_session_id,p_term_id,e.class_arm_id,true from eligible_class_arms e
    on conflict do nothing returning id,class_arm_id
  ), matched as (
    select s.id,s.class_arm_id from schedules s
    union all
    select f.id,f.class_arm_id from public.fee_items f
    join eligible_class_arms e on e.class_arm_id=f.class_arm_id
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
