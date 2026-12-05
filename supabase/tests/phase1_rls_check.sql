-- =====================================================================
-- FloodRoute - Phase 1 RLS check
-- Run in the Supabase SQL Editor AFTER applying the Phase 1 migration.
-- Everything runs inside a transaction that is rolled back, so no data is kept.
-- The script raises an exception ("FAIL: ...") if any expectation is wrong,
-- and ends with the notice "All Phase 1 RLS checks passed" when everything is fine.
-- =====================================================================
begin;

-- Fixtures (run as the postgres/superuser role, which bypasses RLS)
insert into auth.users (id, email)
values ('00000000-0000-0000-0000-0000000000a1', 'rls-a@example.test'),
       ('00000000-0000-0000-0000-0000000000b2', 'rls-b@example.test');

insert into public.areas (id, name, type)
values ('00000000-0000-0000-0000-0000000000c3', 'RLS test area', 'other');

-- The signup trigger should have created both profiles.
do $$
begin
  if (select count(*) from public.profiles
       where id in ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b2')) <> 2 then
    raise exception 'FAIL: signup trigger did not create profiles';
  end if;
end $$;

-- ---------------- anonymous visitor ----------------
set local role anon;

do $$
declare n int;
begin
  if (select count(*) from public.areas where name = 'RLS test area') <> 1 then
    raise exception 'FAIL: anon should be able to read areas';
  end if;

  begin
    insert into public.areas (name) values ('anon write');
    raise exception 'FAIL: anon was able to insert into areas';
  exception when insufficient_privilege then null;
  end;

  begin
    perform 1 from public.profiles;
    raise exception 'FAIL: anon was able to read profiles';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;

-- ---------------- signed-in user A ----------------
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', true);

do $$
declare
  n int;
begin
  -- Reads: only their own profile is visible.
  select count(*) into n from public.profiles
   where id in ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b2');
  if n <> 1 then
    raise exception 'FAIL: user A should see exactly 1 test profile, saw %', n;
  end if;

  -- Update own display name: allowed.
  update public.profiles set display_name = 'Alice'
   where id = '00000000-0000-0000-0000-0000000000a1';
  get diagnostics n = row_count;
  if n <> 1 then
    raise exception 'FAIL: user A could not update their own profile';
  end if;

  -- Update someone else: silently affects 0 rows under RLS.
  update public.profiles set display_name = 'Hacked'
   where id = '00000000-0000-0000-0000-0000000000b2';
  get diagnostics n = row_count;
  if n <> 0 then
    raise exception 'FAIL: user A updated another user''s profile';
  end if;

  -- Role escalation: blocked by column-level grants.
  begin
    update public.profiles set role = 'admin'
     where id = '00000000-0000-0000-0000-0000000000a1';
    raise exception 'FAIL: user A was able to change their own role';
  exception when insufficient_privilege then null;
  end;

  -- No browser inserts or deletes on profiles.
  begin
    insert into public.profiles (id) values ('00000000-0000-0000-0000-0000000000d4');
    raise exception 'FAIL: authenticated user could insert a profile';
  exception when insufficient_privilege or foreign_key_violation then
    if sqlstate = '23503' then raise exception 'FAIL: insert reached FK check, so it was not blocked by privileges'; end if;
  end;

  begin
    delete from public.profiles where id = '00000000-0000-0000-0000-0000000000a1';
    raise exception 'FAIL: authenticated user could delete a profile';
  exception when insufficient_privilege then null;
  end;

  -- Areas stay read-only for signed-in users too.
  begin
    insert into public.areas (name) values ('user write');
    raise exception 'FAIL: authenticated user could insert into areas';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;

do $$ begin raise notice 'All Phase 1 RLS checks passed'; end $$;

rollback;
