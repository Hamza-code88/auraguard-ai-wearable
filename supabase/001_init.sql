-- AuraGuard Core Schema & Realtime Setup
-- Run this inside the Supabase SQL Editor for your project.

create extension if not exists pgcrypto;

create table if not exists public.devices (
  id uuid primary key default gen_random_uuid(),
  device_code text unique not null,
  child_name text not null default 'Ayaan (Age 8)',
  strap_locked boolean not null default true,
  tamper_intact boolean not null default true,
  skin_contact boolean not null default true,
  supercap_active boolean not null default false,
  battery_pct integer not null default 88,
  threat_score integer not null default 14,
  threat_level text not null default 'SAFE',
  bpm integer not null default 84,
  hrv_ms integer not null default 64,
  gsr_us numeric(5,2) not null default 2.10,
  lat double precision not null default 24.8607,
  lng double precision not null default 67.0011,
  safe_zone_lat double precision not null default 24.8607,
  safe_zone_lng double precision not null default 67.0011,
  safe_zone_radius_m integer not null default 180,
  safe_zone_name text not null default 'Beaconhouse School Safe Zone',
  active_scenario text not null default 'normal_walk',
  audio_buffer_armed boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.telemetry_logs (
  id uuid primary key default gen_random_uuid(),
  device_id uuid references public.devices(id) on delete cascade,
  bpm integer not null,
  hrv_ms integer not null,
  gsr_us numeric(5,2) not null,
  imu_magnitude numeric(6,3) not null,
  threat_score integer not null,
  threat_level text not null,
  false_alarm_suppressed boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.incident_alerts (
  id uuid primary key default gen_random_uuid(),
  device_id uuid references public.devices(id) on delete cascade,
  event_type text not null,
  threat_score integer not null,
  lat double precision not null,
  lng double precision not null,
  zone_label text not null,
  strap_locked_at_event boolean not null default true,
  audio_clip_duration_s integer not null default 0,
  audio_clip_sha256 text,
  ai_summary text not null,
  triage_provider text not null default 'local',
  arweave_tx_id text,
  acknowledged boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_telemetry_device_created
  on public.telemetry_logs (device_id, created_at desc);

create index if not exists idx_incidents_device_created
  on public.incident_alerts (device_id, created_at desc);

-- Enable Realtime full row payloads
alter table public.devices replica identity full;
alter table public.incident_alerts replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'devices'
  ) then
    alter publication supabase_realtime add table public.devices;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'incident_alerts'
  ) then
    alter publication supabase_realtime add table public.incident_alerts;
  end if;
end $$;

-- Permissive hackathon demo RLS (scope to authenticated users before production)
alter table public.devices enable row level security;
alter table public.telemetry_logs enable row level security;
alter table public.incident_alerts enable row level security;

drop policy if exists "Demo allow all devices" on public.devices;
create policy "Demo allow all devices" on public.devices
  for all using (true) with check (true);

drop policy if exists "Demo allow all telemetry" on public.telemetry_logs;
create policy "Demo allow all telemetry" on public.telemetry_logs
  for all using (true) with check (true);

drop policy if exists "Demo allow all incidents" on public.incident_alerts;
create policy "Demo allow all incidents" on public.incident_alerts
  for all using (true) with check (true);

-- Seed default digital twin device
insert into public.devices (
  device_code,
  child_name,
  strap_locked,
  tamper_intact,
  skin_contact,
  supercap_active,
  battery_pct,
  threat_score,
  threat_level,
  bpm,
  hrv_ms,
  gsr_us,
  lat,
  lng,
  safe_zone_lat,
  safe_zone_lng,
  safe_zone_radius_m,
  safe_zone_name,
  active_scenario,
  audio_buffer_armed
)
values (
  'AURAGUARD-SIM-01',
  'Ayaan (Age 8)',
  true,
  true,
  true,
  false,
  88,
  14,
  'SAFE',
  84,
  64,
  2.10,
  24.8607,
  67.0011,
  24.8607,
  67.0011,
  180,
  'School Safe Zone',
  'normal_walk',
  false
)
on conflict (device_code) do nothing;
