-- =============================================================================
-- Migration: Optional anonymous baseline questions (psychology team)
-- Run once in Supabase Dashboard → SQL Editor. Safe to re-run (idempotent).
-- =============================================================================
-- Stores the one-time, optional onboarding answers in a dedicated table
-- (previously they were only appended to telemetry_events as JSON).
-- No PII: age is a range, every field allows 'prefer-not-to-say'.
-- Counselors have NO access (no RLS policy); only the server service role
-- reads it for the anonymized research export.
-- =============================================================================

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

alter table public.student_baselines enable row level security;

drop trigger if exists trg_student_baselines_updated_at on public.student_baselines;
create trigger trg_student_baselines_updated_at
  before update on public.student_baselines
  for each row execute function public.set_updated_at();

grant all privileges on public.student_baselines to service_role;
