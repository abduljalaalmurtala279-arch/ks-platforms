-- Provision a school tenant for a confirmed Supabase Auth registration.
-- The auth trigger only acts when signup_type=school_registration is present.
-- Schools receive a 30-day trial and the proprietor gets school-scoped defaults.

create or replace function public.provision_school_registration()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  metadata jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  school_name text := trim(coalesce(metadata->>'school_name', ''));
  school_slug text := lower(trim(coalesce(metadata->>'school_slug', '')));
  owner_name text := trim(coalesce(metadata->>'owner_name', ''));
  owner_phone text := trim(coalesce(metadata->>'phone', ''));
  new_school_id uuid;
  proprietor_role_id uuid;
begin
  if metadata->>'signup_type' is distinct from 'school_registration' then
    return new;
  end if;

  if length(school_name) not between 2 and 180
     or school_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
     or length(school_slug) > 60
     or length(owner_name) not between 2 and 160
     or length(owner_phone) not between 7 and 30 then
    raise exception 'School registration details are incomplete or invalid' using errcode = '22023';
  end if;

  insert into public.schools(name, slug, status, trial_ends_at)
  values (school_name, school_slug, 'trial', now() + interval '30 days')
  returning id into new_school_id;

  insert into public.profiles(user_id, display_name, phone)
  values (new.id, owner_name, owner_phone);

  select id into proprietor_role_id from public.roles where role_key = 'school_proprietor';
  if proprietor_role_id is null then
    raise exception 'School proprietor role is not configured' using errcode = '23514';
  end if;

  insert into public.school_memberships(school_id, user_id, role_id, status)
  values (new_school_id, new.id, proprietor_role_id, 'active');

  insert into public.school_role_permissions(school_id, role_id, permission_key, allowed)
  select new_school_id, proprietor_role_id, p.permission_key, true
  from public.permissions p
  where p.permission_key not like 'platform.%';

  return new;
end
$$;

revoke all on function public.provision_school_registration() from public, anon, authenticated;

create trigger auth_user_provision_school_registration
after insert on auth.users
for each row execute function public.provision_school_registration();
