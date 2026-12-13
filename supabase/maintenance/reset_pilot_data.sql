-- =============================================================================
-- ⚠️  RESET PILOT DATA — PERMANENTLY DELETES ALL STUDENT DATA  ⚠️
-- =============================================================================
-- Run ONCE in Supabase Dashboard → SQL Editor, right before the real pilot
-- starts, to remove test records created during development (localhost tests).
--
-- Deletes: anonymous students, check-ins, baseline answers, counselor requests,
--          peer signals, crisis alerts, telemetry events.
-- Keeps:   table structure, RLS policies, the campus_climate_daily view and the
--          counselors table (counselor Supabase Auth accounts).
--
-- NEVER run this after the pilot has started: collected data cannot be restored.
-- =============================================================================

begin;

truncate table
  public.telemetry_events,
  public.peer_signals,
  public.crisis_alerts,
  public.counselor_requests,
  public.student_baselines,
  public.check_ins,
  public.anonymous_students;

commit;

-- Verification: every count below should be 0
select 'anonymous_students' as table_name, count(*) from public.anonymous_students
union all select 'check_ins', count(*) from public.check_ins
union all select 'student_baselines', count(*) from public.student_baselines
union all select 'counselor_requests', count(*) from public.counselor_requests
union all select 'peer_signals', count(*) from public.peer_signals
union all select 'crisis_alerts', count(*) from public.crisis_alerts
union all select 'telemetry_events', count(*) from public.telemetry_events;
