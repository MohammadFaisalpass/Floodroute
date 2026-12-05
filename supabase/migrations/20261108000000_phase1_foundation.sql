-- =====================================================================
-- FloodRoute - Phase 1 foundation
-- Creates only the minimum shared foundation: areas + profiles.
-- Later phases add feature tables (reports, routes, places, ...) in new migrations.
--
-- Security model (see docs/architecture.md):
--   * RLS is enabled on every table.
--   * Browsers (anon / authenticated) get the smallest set of privileges they need.
--   * The Express server uses the service-role key, which bypasses RLS, and must
--     authorise each request itself before writing.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Shared helper: keep updated_at current
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- areas: geographic reference data (division, district, upazila, ...)
-- No data is seeded here. Real area data is added deliberately later.
-- ---------------------------------------------------------------------
create table public.areas (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) > 0),
  name_local  text,
  type        text not null default 'other'
                check (type in ('division', 'district', 'upazila', 'union', 'city', 'ward', 'other')),
  parent_id   uuid references public.areas (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.areas is 'Geographic areas used to group reports and places. Public read-only reference data.';

create index areas_parent_id_idx on public.areas (parent_id);

create trigger areas_set_updated_at
  before update on public.areas
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- profiles: one row per signed-up user (linked to Supabase Auth)
-- ---------------------------------------------------------------------
create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  display_name  text check (display_name is null or char_length(display_name) <= 80),
  role          text not null default 'citizen'
                  check (role in ('citizen', 'volunteer', 'admin')),
  area_id       uuid references public.areas (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

comment on table public.profiles is 'Public-app profile for each auth user. Role changes happen server-side only.';

create index profiles_area_id_idx on public.profiles (area_id);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Create a profile automatically whenever someone signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, nullif(left(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 80), ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.areas    enable row level security;
alter table public.profiles enable row level security;

-- areas: anyone may read; nobody may write from the browser.
create policy "areas are readable by everyone"
  on public.areas for select
  to anon, authenticated
  using (true);

-- profiles: a signed-in user can read and edit only their own row.
create policy "users can read their own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- No insert/delete policies for browsers: profiles are created by the trigger above
-- and removed with the auth user. Admin/service operations use the service-role key.

-- ---------------------------------------------------------------------
-- Table privileges (defence in depth on top of RLS)
-- ---------------------------------------------------------------------
revoke all on public.areas    from anon, authenticated;
revoke all on public.profiles from anon, authenticated;

grant select on public.areas to anon, authenticated;

grant select on public.profiles to authenticated;
-- Column-level grant: users may change their display name and area, but never their role.
grant update (display_name, area_id) on public.profiles to authenticated;
