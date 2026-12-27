-- Keep password-recovery sessions out of school and platform data until Auth confirms a password change.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create table private.password_recovery_gate (
  user_id uuid primary key references auth.users(id) on delete cascade,
  prior_password_hash text not null,
  started_at timestamptz not null default now()
);
revoke all on table private.password_recovery_gate from public, anon, authenticated;

create function private.is_password_recovery_jwt()
returns boolean language sql stable set search_path = '' as $$
  select coalesce((select auth.jwt() ->> 'authentication_method') = 'recovery', false)
    or exists (
      select 1
      from jsonb_array_elements(coalesce((select auth.jwt() -> 'amr'), '[]'::jsonb)) as claims(item)
      where claims.item ->> 'method' = 'recovery'
    );
$$;

revoke all on function private.is_password_recovery_jwt() from public, anon, authenticated;

create function public.password_recovery_required()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_password_recovery_jwt()
    or exists (select 1 from private.password_recovery_gate g where g.user_id = (select auth.uid()));
$$;
revoke all on function public.password_recovery_required() from public, anon;
grant execute on function public.password_recovery_required() to authenticated;

create function public.begin_password_recovery()
returns void language plpgsql security definer set search_path = '' as $$
declare actor_id uuid := (select auth.uid());
begin
  if actor_id is null then
    raise exception 'A signed-in recovery session is required' using errcode = '42501';
  end if;
  if not private.is_password_recovery_jwt()
     and not exists (select 1 from private.password_recovery_gate g where g.user_id = actor_id) then
    raise exception 'This session did not come from password recovery' using errcode = '42501';
  end if;
  insert into private.password_recovery_gate (user_id, prior_password_hash)
  select u.id, u.encrypted_password from auth.users u where u.id = actor_id
  on conflict (user_id) do nothing;
  if not exists (select 1 from private.password_recovery_gate g where g.user_id = actor_id) then
    raise exception 'The recovery account could not be verified' using errcode = '42501';
  end if;
end;
$$;

-- Storage is exposed separately from public tables; gate authenticated object access too.
do $$
begin
  if exists (
    select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'storage' and c.relname = 'objects' and c.relrowsecurity
  ) then
    execute 'create policy password_recovery_guard_storage_objects on storage.objects as restrictive for all to authenticated using (not (select public.password_recovery_required())) with check (not (select public.password_recovery_required()))';
  end if;
end;
$$;
revoke all on function public.begin_password_recovery() from public, anon;
grant execute on function public.begin_password_recovery() to authenticated;

create function public.complete_password_recovery()
returns void language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid := (select auth.uid());
  prior_hash text;
  current_hash text;
begin
  if actor_id is null then
    raise exception 'A signed-in recovery session is required' using errcode = '42501';
  end if;
  select g.prior_password_hash into prior_hash
  from private.password_recovery_gate g where g.user_id = actor_id for update;
  if prior_hash is null then
    raise exception 'Password recovery has not been started for this session' using errcode = '42501';
  end if;
  select u.encrypted_password into current_hash from auth.users u where u.id = actor_id;
  if current_hash is null or current_hash = prior_hash then
    raise exception 'Save a new password before continuing' using errcode = '42501';
  end if;
  delete from private.password_recovery_gate where user_id = actor_id;
end;
$$;
revoke all on function public.complete_password_recovery() from public, anon;
grant execute on function public.complete_password_recovery() to authenticated;

do $$
declare
  protected_table record;
  policy_name text;
begin
  for protected_table in
    select c.relname
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p') and c.relrowsecurity
  loop
    policy_name := 'password_recovery_guard_' || left(protected_table.relname, 26) || '_' || substr(md5(protected_table.relname), 1, 8);
    execute format('create policy %I on public.%I as restrictive for all to authenticated using (not (select public.password_recovery_required())) with check (not (select public.password_recovery_required()))', policy_name, protected_table.relname);
  end loop;
end;
$$;

-- RLS does not constrain SECURITY DEFINER RPCs. Add the same recovery lock to
-- every authenticated SECURITY DEFINER RPC while leaving service-only trigger
-- functions alone. The normal school membership checks remain unchanged.
do $$
declare
  protected_function record;
  function_definition text;
begin
  for protected_function in
    select p.oid, p.proname, l.lanname
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    join pg_language l on l.oid = p.prolang
    where n.nspname = 'public'
      and p.prosecdef
      and has_function_privilege('authenticated', p.oid, 'EXECUTE')
      and p.proname not in ('password_recovery_required', 'begin_password_recovery', 'complete_password_recovery')
  loop
    function_definition := pg_get_functiondef(protected_function.oid);
    if protected_function.lanname = 'plpgsql' then
      function_definition := regexp_replace(
        function_definition,
        E'\\nbegin\\n',
        E'\nbegin\n  if (select auth.uid()) is not null and public.password_recovery_required() then\n    raise exception ''Save your new password before using this function'' using errcode = ''42501'';\n  end if;\n',
        'i'
      );
    elsif protected_function.proname in ('has_school_permission', 'has_school_role', 'is_school_member') then
      function_definition := replace(
        function_definition,
        E'AS $function$\n  select exists (',
        E'AS $function$\n  select not public.password_recovery_required() and exists ('
      );
    elsif protected_function.proname in ('resolve_school_branding_for_host', 'resolve_school_for_host') then
      function_definition := replace(function_definition, 'where d.hostname =', 'where not public.password_recovery_required() and d.hostname =');
    elsif protected_function.proname = 'resolve_school_for_login' then
      function_definition := replace(function_definition, 'where s.slug =', 'where not public.password_recovery_required() and s.slug =');
    else
      raise exception 'No recovery guard is defined for authenticated SECURITY DEFINER function %', protected_function.proname;
    end if;
    execute function_definition;
  end loop;
end;
$$;
