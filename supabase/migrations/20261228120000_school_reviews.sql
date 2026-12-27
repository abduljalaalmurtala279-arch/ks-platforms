-- Additive, tenant-safe school reviews. Reviews remain private until approved by a platform administrator.
create function public.resolve_school_for_login(p_school_code text)
returns table (school_id uuid, school_name text)
language sql stable security definer set search_path = '' as $$
  select s.id, s.name
  from public.schools s
  where s.slug = lower(trim(coalesce(p_school_code, '')))
    and s.status in ('trial','active','renewal_required')
  limit 1
$$;
revoke all on function public.resolve_school_for_login(text) from public;
grant execute on function public.resolve_school_for_login(text) to anon, authenticated;

create table public.school_reviews (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete restrict,
  public_school_name text not null check (length(trim(public_school_name)) between 2 and 180),
  reviewer_display_name text not null check (length(trim(reviewer_display_name)) between 2 and 160),
  rating smallint not null check (rating between 1 and 5),
  review_text text not null check (length(trim(review_text)) between 20 and 1200),
  status text not null default 'pending' check (status in ('pending','published','rejected')),
  created_at timestamptz not null default now(),
  unique (school_id)
);

create index school_reviews_public_feed_idx
  on public.school_reviews (created_at desc)
  where status = 'published';

create function public.guard_school_review_moderation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status
     and not exists (
       select 1 from public.platform_super_admins a
       where a.user_id = (select auth.uid())
     ) then
    raise exception 'Only a platform administrator can publish or reject a school review' using errcode = '42501';
  end if;
  return new;
end
$$;

revoke all on function public.guard_school_review_moderation() from public, anon, authenticated;
create trigger school_reviews_guard_moderation
before update of status on public.school_reviews
for each row execute function public.guard_school_review_moderation();

alter table public.school_reviews enable row level security;
revoke all on public.school_reviews from public, anon, authenticated;
grant select on public.school_reviews to anon, authenticated;
grant insert (school_id, public_school_name, reviewer_display_name, rating, review_text)
  on public.school_reviews to authenticated;
grant update (public_school_name, reviewer_display_name, rating, review_text)
  on public.school_reviews to authenticated;
grant update (status) on public.school_reviews to authenticated;

create policy school_reviews_public_published_read
  on public.school_reviews for select to anon
  using (status = 'published');

create policy school_reviews_authenticated_read
  on public.school_reviews for select to authenticated
  using (
    status = 'published'
    or public.has_school_permission(school_id, 'school.settings.manage')
    or exists (
      select 1 from public.platform_super_admins a
      where a.user_id = (select auth.uid())
    )
  );

create policy school_reviews_school_submit
  on public.school_reviews for insert to authenticated
  with check (public.has_school_permission(school_id, 'school.settings.manage'));

create policy school_reviews_school_edit_content
  on public.school_reviews for update to authenticated
  using (public.has_school_permission(school_id, 'school.settings.manage'))
  with check (public.has_school_permission(school_id, 'school.settings.manage'));

create policy school_reviews_platform_moderate
  on public.school_reviews for update to authenticated
  using (exists (select 1 from public.platform_super_admins a where a.user_id = (select auth.uid())))
  with check (exists (select 1 from public.platform_super_admins a where a.user_id = (select auth.uid())));
