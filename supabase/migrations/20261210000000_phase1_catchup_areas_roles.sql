-- FloodRoute Phase 1 catch-up for databases where Phase 2 created profiles first.
-- Safe after Phase 1, Phase 2, or the manually executed catch-up SQL.
begin;

do $preflight$
begin
  if to_regclass('public.profiles') is null then
    raise exception 'Phase 1 catch-up requires public.profiles (Phase 2). Nothing was changed.';
  end if;
  if to_regprocedure('public.set_updated_at()') is null then
    raise exception 'Phase 1 catch-up requires public.set_updated_at(). Nothing was changed.';
  end if;
end
$preflight$;

create table if not exists public.areas (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) > 0),
  name_local text,
  type text not null default 'other'
    check (type in ('division','district','upazila','union','city','ward','other')),
  parent_id uuid references public.areas(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists areas_parent_id_idx on public.areas(parent_id);

drop trigger if exists areas_set_updated_at on public.areas;
create trigger areas_set_updated_at before update on public.areas
  for each row execute function public.set_updated_at();

alter table public.areas enable row level security;
drop policy if exists "areas are readable by everyone" on public.areas;
create policy "areas are readable by everyone" on public.areas
  for select to anon, authenticated using (true);
revoke all on public.areas from anon, authenticated;
grant select on public.areas to anon, authenticated;

alter table public.profiles add column if not exists role text not null default 'citizen';
alter table public.profiles add column if not exists area_id uuid references public.areas(id) on delete set null;

do $constraints$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid='public.profiles'::regclass and conname='profiles_role_check'
  ) then
    alter table public.profiles add constraint profiles_role_check
      check (role in ('citizen','volunteer','admin')) not valid;
  end if;
end
$constraints$;
create index if not exists profiles_area_id_idx on public.profiles(area_id);

-- Keep role and area assignment server/admin controlled; users may edit display_name only.
revoke update on public.profiles from anon, authenticated;
grant update (display_name) on public.profiles to authenticated;

commit;
