-- Seed Bangladesh's 8 divisions and 64 districts as geographic reference rows.
-- Names and division membership match client/src/lib/bangladeshGeo.js.
-- Idempotent: existing rows are preserved; no reports or user data are modified.
begin;

with division_names(name) as (
  values
  ('Dhaka'),
  ('Chattogram'),
  ('Rajshahi'),
  ('Khulna'),
  ('Barishal'),
  ('Sylhet'),
  ('Rangpur'),
  ('Mymensingh')
)
insert into public.areas (name, type)
select d.name, 'division'
from division_names d
where not exists (
  select 1 from public.areas a where a.name=d.name and a.type='division' and a.parent_id is null
);

with district_names(name, division_name) as (
  values
  ('Dhaka', 'Dhaka'),
  ('Faridpur', 'Dhaka'),
  ('Gazipur', 'Dhaka'),
  ('Gopalganj', 'Dhaka'),
  ('Kishoreganj', 'Dhaka'),
  ('Madaripur', 'Dhaka'),
  ('Manikganj', 'Dhaka'),
  ('Munshiganj', 'Dhaka'),
  ('Narayanganj', 'Dhaka'),
  ('Narsingdi', 'Dhaka'),
  ('Rajbari', 'Dhaka'),
  ('Shariatpur', 'Dhaka'),
  ('Tangail', 'Dhaka'),
  ('Bandarban', 'Chattogram'),
  ('Brahmanbaria', 'Chattogram'),
  ('Chandpur', 'Chattogram'),
  ('Chattogram', 'Chattogram'),
  ('Cumilla', 'Chattogram'),
  ('Cox''s Bazar', 'Chattogram'),
  ('Feni', 'Chattogram'),
  ('Khagrachhari', 'Chattogram'),
  ('Lakshmipur', 'Chattogram'),
  ('Noakhali', 'Chattogram'),
  ('Rangamati', 'Chattogram'),
  ('Bogura', 'Rajshahi'),
  ('Chapainawabganj', 'Rajshahi'),
  ('Joypurhat', 'Rajshahi'),
  ('Naogaon', 'Rajshahi'),
  ('Natore', 'Rajshahi'),
  ('Pabna', 'Rajshahi'),
  ('Rajshahi', 'Rajshahi'),
  ('Sirajganj', 'Rajshahi'),
  ('Bagerhat', 'Khulna'),
  ('Chuadanga', 'Khulna'),
  ('Jashore', 'Khulna'),
  ('Jhenaidah', 'Khulna'),
  ('Khulna', 'Khulna'),
  ('Kushtia', 'Khulna'),
  ('Magura', 'Khulna'),
  ('Meherpur', 'Khulna'),
  ('Narail', 'Khulna'),
  ('Satkhira', 'Khulna'),
  ('Barguna', 'Barishal'),
  ('Barishal', 'Barishal'),
  ('Bhola', 'Barishal'),
  ('Jhalokati', 'Barishal'),
  ('Patuakhali', 'Barishal'),
  ('Pirojpur', 'Barishal'),
  ('Habiganj', 'Sylhet'),
  ('Moulvibazar', 'Sylhet'),
  ('Sunamganj', 'Sylhet'),
  ('Sylhet', 'Sylhet'),
  ('Dinajpur', 'Rangpur'),
  ('Gaibandha', 'Rangpur'),
  ('Kurigram', 'Rangpur'),
  ('Lalmonirhat', 'Rangpur'),
  ('Nilphamari', 'Rangpur'),
  ('Panchagarh', 'Rangpur'),
  ('Rangpur', 'Rangpur'),
  ('Thakurgaon', 'Rangpur'),
  ('Jamalpur', 'Mymensingh'),
  ('Mymensingh', 'Mymensingh'),
  ('Netrokona', 'Mymensingh'),
  ('Sherpur', 'Mymensingh')
)
insert into public.areas (name, type, parent_id)
select d.name, 'district', parent.id
from district_names d
join public.areas parent
  on parent.name=d.division_name and parent.type='division' and parent.parent_id is null
where not exists (
  select 1 from public.areas existing
  where existing.name=d.name and existing.type='district' and existing.parent_id=parent.id
);

do $validate_expiry$
begin
  if exists (select 1 from public.reports where expires_at <= observed_at) then
    raise exception 'Cannot validate reports_expiry_after_observed: historical violations exist.';
  end if;
  alter table public.reports validate constraint reports_expiry_after_observed;
end
$validate_expiry$;

commit;
