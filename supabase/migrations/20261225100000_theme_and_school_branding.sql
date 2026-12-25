-- Theme settings are separate from school-owned branding. This file is local only.
create table public.platform_design_settings (
  singleton boolean primary key default true check (singleton),
  palette text not null default 'navy-gold' check (palette in ('graphite-cobalt','charcoal-teal','navy-gold')),
  appearance text not null default 'system' check (appearance in ('light','dark','system')),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
insert into public.platform_design_settings(singleton,palette,appearance) values (true,'navy-gold','system') on conflict (singleton) do nothing;
alter table public.platform_design_settings enable row level security;
create policy platform_design_admin_read on public.platform_design_settings for select to authenticated
  using (exists (select 1 from public.platform_super_admins a where a.user_id = (select auth.uid())));
create policy platform_design_admin_update on public.platform_design_settings for update to authenticated
  using (exists (select 1 from public.platform_super_admins a where a.user_id = (select auth.uid())))
  with check (exists (select 1 from public.platform_super_admins a where a.user_id = (select auth.uid())));
grant select, update on public.platform_design_settings to authenticated;
create trigger platform_design_audit after update on public.platform_design_settings for each row execute function public.audit_row_change();

create table public.school_branding (
  school_id uuid primary key references public.schools(id) on delete cascade,
  logo_object_path text,
  primary_color text check (primary_color ~ '^#[0-9A-Fa-f]{6}$'),
  secondary_color text check (secondary_color ~ '^#[0-9A-Fa-f]{6}$'),
  accent_color text check (accent_color ~ '^#[0-9A-Fa-f]{6}$'),
  appearance text not null default 'system' check (appearance in ('light','dark','system')),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.school_branding enable row level security;
create policy school_branding_member_read on public.school_branding for select to authenticated
  using (public.is_school_member(school_id));
create policy school_branding_admin_insert on public.school_branding for insert to authenticated
  with check (public.has_school_permission(school_id,'school.settings.manage'));
create policy school_branding_admin_update on public.school_branding for update to authenticated
  using (public.has_school_permission(school_id,'school.settings.manage'))
  with check (public.has_school_permission(school_id,'school.settings.manage'));
grant select, insert, update on public.school_branding to authenticated;
create trigger school_branding_audit after insert or update on public.school_branding for each row execute function public.audit_row_change();

create or replace function public.resolve_school_branding_for_host(p_host text)
returns table(school_name text, logo_object_path text, primary_color text, secondary_color text, accent_color text, appearance text)
language sql stable security definer set search_path = '' as $$
  select s.name, b.logo_object_path, b.primary_color, b.secondary_color, b.accent_color, coalesce(b.appearance,'system')
  from public.school_domains d join public.schools s on s.id = d.school_id
  left join public.school_branding b on b.school_id = s.id
  where d.hostname = lower(trim(p_host)) and d.is_verified and s.status in ('trial','active','renewal_required')
  limit 1
$$;
revoke all on function public.resolve_school_branding_for_host(text) from public;
grant execute on function public.resolve_school_branding_for_host(text) to anon, authenticated;

-- School logos are public brand assets; all other school documents need separate private policies.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('school-logos','school-logos',true,2097152,array['image/png','image/jpeg','image/webp'])
on conflict (id) do nothing;
create policy school_logo_manager_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'school-logos' and public.has_school_permission(((storage.foldername(name))[1])::uuid,'school.settings.manage'));
create policy school_logo_manager_update on storage.objects for update to authenticated
  using (bucket_id = 'school-logos' and public.has_school_permission(((storage.foldername(name))[1])::uuid,'school.settings.manage'))
  with check (bucket_id = 'school-logos' and public.has_school_permission(((storage.foldername(name))[1])::uuid,'school.settings.manage'));
create policy school_logo_manager_delete on storage.objects for delete to authenticated
  using (bucket_id = 'school-logos' and public.has_school_permission(((storage.foldername(name))[1])::uuid,'school.settings.manage'));
