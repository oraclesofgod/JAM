create table if not exists public.delivery_zones (
  id uuid primary key default gen_random_uuid(),
  state text not null,
  fee_kobo bigint not null default 0 check (fee_kobo >= 0),
  eta_min_days integer not null default 1 check (eta_min_days >= 0),
  eta_max_days integer not null default 5 check (eta_max_days >= eta_min_days),
  is_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists delivery_zones_state_normalized_uidx
  on public.delivery_zones (lower(trim(state)));

insert into public.delivery_zones(state)
values
  ('Abia'),('Adamawa'),('Akwa Ibom'),('Anambra'),('Bauchi'),('Bayelsa'),('Benue'),
  ('Borno'),('Cross River'),('Delta'),('Ebonyi'),('Edo'),('Ekiti'),('Enugu'),
  ('FCT'),('Gombe'),('Imo'),('Jigawa'),('Kaduna'),('Kano'),('Katsina'),('Kebbi'),
  ('Kogi'),('Kwara'),('Lagos'),('Nasarawa'),('Niger'),('Ogun'),('Ondo'),('Osun'),
  ('Oyo'),('Plateau'),('Rivers'),('Sokoto'),('Taraba'),('Yobe'),('Zamfara')
on conflict do nothing;

alter table public.delivery_zones enable row level security;
revoke all on public.delivery_zones from public;
grant select on public.delivery_zones to anon,authenticated;
grant all on public.delivery_zones to service_role;

drop policy if exists delivery_zones_public_enabled_select on public.delivery_zones;
create policy delivery_zones_public_enabled_select
  on public.delivery_zones for select to anon,authenticated
  using (is_enabled = true);

drop policy if exists delivery_zones_admin_manage on public.delivery_zones;
create policy delivery_zones_admin_manage
  on public.delivery_zones for all to authenticated
  using (private.is_jam_admin())
  with check (private.is_jam_admin());
