-- =============================================================================
-- CampusPulse (KampüsNabız) — Supabase PostgreSQL Schema & Row Level Security
-- GLB300 Interdisciplinary Project (Abdullah Gül University)
-- =============================================================================
-- Privacy-by-Design:
--   * Zero PII stored (no names, emails, student IDs, or IP addresses).
--   * Student identities are server-salted cryptographic UUIDs derived via
--     HMAC-SHA256(PSEUDONYM_SALT, recovery_code) — never plaintext tokens.
--   * RLS is enabled on every table. Direct public (anon) access is denied;
--     all student & counselor operations go through authenticated server
--     Route Handlers (HTTP-only signed session cookies) or verified counselors.
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. Anonymous Students (Salted Cryptographic UUIDs)
-- -----------------------------------------------------------------------------
create table if not exists public.anonymous_students (
  id uuid primary key,
  pseudonym text not null,
  cohort text not null default 'GLB300-2026',
  consent_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  last_active_at timestamptz not null default now()
);

create index if not exists idx_anonymous_students_cohort
  on public.anonymous_students (cohort);

-- -----------------------------------------------------------------------------
-- 2. Daily 3+1 Check-Ins
-- -----------------------------------------------------------------------------
create table if not exists public.check_ins (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.anonymous_students(id) on delete cascade,
  check_in_date date not null default current_date,
  mood smallint not null check (mood between 1 and 5),
  campus_feeling text not null check (campus_feeling in ('yes', 'partially', 'no')),
  peer_observation text not null default 'prefer-not-to-say'
    check (peer_observation in ('yes', 'no', 'prefer-not-to-say')),
  reflection text check (reflection is null or char_length(reflection) <= 140),
  completion_seconds numeric(6,2) check (completion_seconds is null or completion_seconds >= 0),
  triage_score numeric(5,2),
  crisis_triggered boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_check_ins_student_created
  on public.check_ins (student_id, created_at desc);

create index if not exists idx_check_ins_date
  on public.check_ins (check_in_date desc);

-- -----------------------------------------------------------------------------
-- 3. Voluntary Counselor Support Requests (Tier 1 Soft-Nudge & Triage Queue)
-- -----------------------------------------------------------------------------
create table if not exists public.counselor_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.anonymous_students(id) on delete cascade,
  pseudonym text not null,
  topic text not null,
  preference text not null,
  mood_level smallint not null check (mood_level between 1 and 5),
  student_note text not null default '' check (char_length(student_note) <= 300),
  status text not null default 'Pending Review'
    check (status in ('Pending Review', 'Scheduled', 'Completed')),
  scheduled_slot text,
  trigger_source text not null default 'tier1_soft_nudge'
    check (trigger_source in ('tier1_soft_nudge', 'voluntary', 'tier2_crisis')),
  priority_score numeric(5,2) not null default 0,
  -- Voluntary contact consent: cleared automatically when status = Completed
  contact_consent boolean not null default false,
  contact_name text check (contact_name is null or char_length(contact_name) <= 80),
  contact_detail text check (contact_detail is null or char_length(contact_detail) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_counselor_requests_student
  on public.counselor_requests (student_id, created_at desc);

create index if not exists idx_counselor_requests_status
  on public.counselor_requests (status, created_at desc);

-- Auto-update updated_at timestamp
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_counselor_requests_updated_at on public.counselor_requests;
create trigger trg_counselor_requests_updated_at
  before update on public.counselor_requests
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. Peer Signals (SDG 16 — Anonymous Peer Distress Indicators, Zero Names)
-- -----------------------------------------------------------------------------
create table if not exists public.peer_signals (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.anonymous_students(id) on delete cascade,
  check_in_id uuid references public.check_ins(id) on delete set null,
  signal_date date not null default current_date,
  campus_feeling text not null check (campus_feeling in ('yes', 'partially', 'no')),
  reviewed boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_peer_signals_date
  on public.peer_signals (signal_date desc);

-- -----------------------------------------------------------------------------
-- 5. Tier 2 Crisis Alerts (Pseudonymous On-Duty Counselor Alert Log)
-- -----------------------------------------------------------------------------
create table if not exists public.crisis_alerts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.anonymous_students(id) on delete cascade,
  pseudonym text not null,
  severity text not null default 'high' check (severity in ('elevated', 'high')),
  status text not null default 'Open' check (status in ('Open', 'Acknowledged', 'Resolved')),
  source text not null default 'micro_vent_keyword',
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index if not exists idx_crisis_alerts_status
  on public.crisis_alerts (status, created_at desc);

-- -----------------------------------------------------------------------------
-- 6. Pilot Telemetry Events (Non-PII Impact Measurement)
-- -----------------------------------------------------------------------------
create table if not exists public.telemetry_events (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references public.anonymous_students(id) on delete set null,
  event_type text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_telemetry_events_type_created
  on public.telemetry_events (event_type, created_at desc);

-- -----------------------------------------------------------------------------
-- 6b. Optional Anonymous Baseline (Psychology Team, One-Time Onboarding)
--     Age as a range; every field allows 'prefer-not-to-say'. No counselor
--     access (no RLS policy) — server-only, used in the anonymized export.
-- -----------------------------------------------------------------------------
create table if not exists public.student_baselines (
  student_id uuid primary key references public.anonymous_students(id) on delete cascade,
  age_range text
    check (age_range is null or age_range in ('17-18', '19-20', '21-22', '23-plus', 'prefer-not-to-say')),
  settlement_type text
    check (settlement_type is null or settlement_type in ('village', 'town', 'city-center', 'prefer-not-to-say')),
  income_level text
    check (income_level is null or income_level in ('low', 'medium', 'high', 'prefer-not-to-say')),
  parents_marital_status text
    check (parents_marital_status is null or parents_marital_status in ('married', 'divorced-separated', 'other', 'prefer-not-to-say')),
  parents_living_status text
    check (parents_living_status is null or parents_living_status in ('both-alive', 'only-mother-alive', 'only-father-alive', 'neither-alive', 'prefer-not-to-say')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_student_baselines_updated_at on public.student_baselines;
create trigger trg_student_baselines_updated_at
  before update on public.student_baselines
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 7. Licensed Counselors Registry (RBAC for Supabase Auth)
-- -----------------------------------------------------------------------------
create table if not exists public.counselors (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  role text not null default 'counselor' check (role in ('counselor', 'admin')),
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 8. Row Level Security (RLS) — Strict Deny-By-Default for Public/Anon Clients
-- -----------------------------------------------------------------------------
alter table public.anonymous_students enable row level security;
alter table public.check_ins enable row level security;
alter table public.counselor_requests enable row level security;
alter table public.peer_signals enable row level security;
alter table public.crisis_alerts enable row level security;
alter table public.telemetry_events enable row level security;
alter table public.student_baselines enable row level security;
alter table public.counselors enable row level security;

-- Helper function: verifies if current Supabase Auth user is a registered counselor
create or replace function public.is_counselor()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.counselors where user_id = auth.uid()
  );
$$;

-- Counselors authenticated via Supabase Auth may read/manage triage queues
drop policy if exists "Counselors can view counselor_requests" on public.counselor_requests;
create policy "Counselors can view counselor_requests"
  on public.counselor_requests
  for select
  to authenticated
  using (public.is_counselor());

drop policy if exists "Counselors can update counselor_requests" on public.counselor_requests;
create policy "Counselors can update counselor_requests"
  on public.counselor_requests
  for update
  to authenticated
  using (public.is_counselor())
  with check (public.is_counselor());

drop policy if exists "Counselors can view crisis_alerts" on public.crisis_alerts;
create policy "Counselors can view crisis_alerts"
  on public.crisis_alerts
  for select
  to authenticated
  using (public.is_counselor());

drop policy if exists "Counselors can update crisis_alerts" on public.crisis_alerts;
create policy "Counselors can update crisis_alerts"
  on public.crisis_alerts
  for update
  to authenticated
  using (public.is_counselor())
  with check (public.is_counselor());

drop policy if exists "Counselors can view peer_signals" on public.peer_signals;
create policy "Counselors can view peer_signals"
  on public.peer_signals
  for select
  to authenticated
  using (public.is_counselor());

drop policy if exists "Counselors can read own profile" on public.counselors;
create policy "Counselors can read own profile"
  on public.counselors
  for select
  to authenticated
  using (user_id = auth.uid());

-- Note: No SELECT/INSERT/UPDATE/DELETE policies are granted to the `anon` role.
-- All student operations execute through Next.js server Route Handlers using
-- signed HTTP-only session cookies and the server-only service role client.

-- -----------------------------------------------------------------------------
-- 9. Explicit Role Grants (Safe even when auto-grant is disabled)
-- -----------------------------------------------------------------------------
grant usage on schema public to service_role, authenticated;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant select, update on public.counselor_requests, public.crisis_alerts to authenticated;
grant select on public.peer_signals, public.counselors to authenticated;

-- -----------------------------------------------------------------------------
-- 10. Aggregated Campus Climate View (Zero Individual Identifiers)
-- -----------------------------------------------------------------------------
create or replace view public.campus_climate_daily as
select
  check_in_date,
  count(*)::int as total_check_ins,
  count(distinct student_id)::int as active_students,
  round(avg(mood)::numeric, 2) as avg_mood,
  round(
    100.0 * count(*) filter (where campus_feeling = 'yes') / nullif(count(*), 0),
    1
  ) as belonging_pct,
  count(*) filter (where peer_observation = 'yes')::int as peer_signal_count,
  round(avg(completion_seconds)::numeric, 1) as avg_completion_seconds
from public.check_ins
group by check_in_date
order by check_in_date desc;
