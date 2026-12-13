-- =============================================================================
-- Migration: Voluntary counselor contact consent (option "b")
-- Run once in Supabase Dashboard → SQL Editor. Safe to re-run (idempotent).
-- =============================================================================
-- Students stay pseudonymous by default. Only when a student explicitly ticks
-- "the counselor may contact me" are a name and phone/email stored here.
-- The app clears contact_name / contact_detail automatically when the request
-- is marked Completed (data minimization). Never included in analytics/export.
-- =============================================================================

alter table public.counselor_requests
  add column if not exists contact_consent boolean not null default false,
  add column if not exists contact_name text,
  add column if not exists contact_detail text;

alter table public.counselor_requests
  drop constraint if exists counselor_requests_contact_name_len,
  add constraint counselor_requests_contact_name_len
    check (contact_name is null or char_length(contact_name) <= 80),
  drop constraint if exists counselor_requests_contact_detail_len,
  add constraint counselor_requests_contact_detail_len
    check (contact_detail is null or char_length(contact_detail) <= 120);
