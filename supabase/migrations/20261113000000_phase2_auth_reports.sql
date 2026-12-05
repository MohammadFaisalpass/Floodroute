-- =====================================================================
-- FloodRoute Phase 2: profiles, reports, report-photo storage, RLS
-- Apply with:  supabase db push        (Supabase CLI)
--         or:  paste into Dashboard > SQL Editor and run once.
-- Safe to re-run: tables use IF NOT EXISTS, policies are dropped first.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. PROFILES (linked to auth.users; passwords are NEVER stored here)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) between 1 and 60),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Auto-create a profile whenever someone signs up through Supabase Auth.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    nullif(left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 60), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill profiles for users who already exist (e.g. created during Phase 1 tests).
insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- 2. REPORTS
-- ---------------------------------------------------------------------
create table if not exists public.reports (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles (id) on delete cascade,
  latitude       double precision not null,
  longitude      double precision not null,
  depth_category text not null,
  description    text,
  observed_at    timestamptz not null,
  created_at     timestamptz not null default now(),
  status         text not null default 'approved',
  expires_at     timestamptz not null default (now() + interval '6 hours'),
  photo_path     text,

  constraint reports_latitude_range        check (latitude  between -90  and 90),
  constraint reports_longitude_range       check (longitude between -180 and 180),
  constraint reports_depth_category_valid  check (depth_category in ('ankle', 'knee', 'waist', 'unknown')),
  constraint reports_description_length    check (description is null or char_length(description) <= 500),
  constraint reports_status_valid          check (status in ('pending', 'approved', 'rejected', 'expired')),
  constraint reports_expiry_after_creation check (expires_at > created_at),
  -- A photo path must look like "<owner uuid>/<file uuid>.<ext>" and live in the OWNER's folder.
  constraint reports_photo_path_format check (
    photo_path is null
    or (
      photo_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$'
      and split_part(photo_path, '/', 1) = user_id::text
    )
  )
);

-- Indexes: owner lookups, moderation/status filters, recency, and map bounding-box queries.
create index if not exists reports_user_id_idx      on public.reports (user_id);
create index if not exists reports_status_idx       on public.reports (status);
create index if not exists reports_observed_at_idx  on public.reports (observed_at desc);
create index if not exists reports_lat_lng_idx      on public.reports (latitude, longitude);
create index if not exists reports_active_public_idx
  on public.reports (expires_at) where status = 'approved';
-- Duplicate-report check: same user, recent, nearby.
create index if not exists reports_user_created_idx on public.reports (user_id, created_at desc);

-- NOTE on geographic queries: a plain (latitude, longitude) btree supports bounding-box
-- filters, which is all Phase 2 needs. If later phases need radius/nearest queries at
-- scale, enable PostGIS and add a GiST index on a geography column.

-- ---------------------------------------------------------------------
-- 3. ROW LEVEL SECURITY + GRANTS
--    Default Supabase grants are broad, so we revoke first and grant only what is needed.
-- ---------------------------------------------------------------------

-- profiles ------------------------------------------------------------
alter table public.profiles enable row level security;

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- reports -------------------------------------------------------------
alter table public.reports enable row level security;

revoke all on public.reports from anon, authenticated;
grant select, delete on public.reports to authenticated;
-- Column-level INSERT: clients can NOT set id, created_at, status or expires_at.
-- Those always come from table defaults, so nobody can self-approve or extend expiry.
grant insert (user_id, latitude, longitude, depth_category, description, observed_at, photo_path)
  on public.reports to authenticated;
-- No UPDATE grant at all: reports are immutable for end users in Phase 2.

drop policy if exists reports_select_own on public.reports;
create policy reports_select_own on public.reports
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists reports_insert_own on public.reports;
create policy reports_insert_own on public.reports
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists reports_delete_own on public.reports;
create policy reports_delete_own on public.reports
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- Public read access goes through a VIEW that exposes only safe fields
-- (no user_id, no storage path) for approved, unexpired reports.
create or replace view public.public_reports as
select
  id,
  latitude,
  longitude,
  depth_category,
  description,
  observed_at,
  created_at,
  expires_at,
  (photo_path is not null) as has_photo
from public.reports
where status = 'approved'
  and expires_at > now();

revoke all on public.public_reports from anon, authenticated;
grant select on public.public_reports to anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. STORAGE: private bucket for report photos
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'report-photos',
  'report-photos',
  false,
  5242880,                                             -- 5 MB
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public             = false,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Files must live under "<auth.uid()>/..." so users can only touch their own folder.
-- There is no UPDATE policy (no overwriting) and no anon policy (no public listing).
drop policy if exists "report photos: upload to own folder" on storage.objects;
create policy "report photos: upload to own folder" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'report-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "report photos: read own" on storage.objects;
create policy "report photos: read own" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'report-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "report photos: delete own" on storage.objects;
create policy "report photos: delete own" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'report-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

commit;
