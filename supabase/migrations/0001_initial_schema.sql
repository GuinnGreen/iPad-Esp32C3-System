create extension if not exists pgcrypto;

create type ipad_role as enum ('student', 'teacher', 'special');
create type match_method as enum ('display_name', 'bluetooth_mac_reference', 'unknown');
create type cart_status as enum ('normal', 'warning', 'offline', 'unknown');

create table carts (
  id uuid primary key default gen_random_uuid(),
  cart_code text not null unique,
  name text not null,
  sort_order integer not null,
  is_required_inventory boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table ipads (
  id uuid primary key default gen_random_uuid(),
  display_name text not null unique,
  username text not null unique,
  role ipad_role not null,
  cart_id uuid references carts(id),
  seat_label text,
  serial_number text not null unique,
  udid text not null unique,
  wifi_mac text not null,
  bluetooth_mac text not null,
  os_version text not null,
  ble_capability text not null,
  source_last_inventory_update timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table scanners (
  id uuid primary key default gen_random_uuid(),
  scanner_code text not null unique,
  cart_id uuid not null unique references carts(id),
  name text not null,
  token_hash text not null,
  firmware_version text,
  last_seen_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table ble_observations (
  id uuid primary key default gen_random_uuid(),
  scanner_id uuid not null references scanners(id),
  observed_at timestamptz not null,
  received_at timestamptz not null default now(),
  ble_name text,
  ble_address text,
  rssi integer not null,
  raw_payload jsonb not null default '{}'::jsonb,
  matched_ipad_id uuid references ipads(id),
  match_method match_method not null default 'unknown',
  confidence numeric not null default 0,
  created_at timestamptz not null default now()
);

create table cart_status_snapshots (
  id uuid primary key default gen_random_uuid(),
  cart_id uuid not null references carts(id),
  calculated_at timestamptz not null default now(),
  expected_count integer not null,
  likely_present_count integer not null,
  suspected_missing_count integer not null,
  unexpected_count integer not null,
  scanner_online boolean not null,
  status cart_status not null,
  details jsonb not null default '{}'::jsonb
);

create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_carts_updated_at
before update on carts
for each row
execute function set_updated_at();

create trigger set_ipads_updated_at
before update on ipads
for each row
execute function set_updated_at();

create trigger set_scanners_updated_at
before update on scanners
for each row
execute function set_updated_at();

create index idx_ipads_cart_id on ipads(cart_id);
create index idx_scanners_cart_id on scanners(cart_id);
create index idx_ble_observations_scanner_time on ble_observations(scanner_id, observed_at desc);
create index idx_ble_observations_matched_ipad_time on ble_observations(matched_ipad_id, observed_at desc);
create index idx_cart_status_snapshots_cart_time on cart_status_snapshots(cart_id, calculated_at desc);
