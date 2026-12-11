-- ============================================================================
-- StudyFlow Safe Migration 001: Backend Study Tables, RLS Protection & Indexes
-- Non-destructive: creates tables/indexes only if missing; never drops data.
-- Run once in Supabase Dashboard -> SQL Editor.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  daily_target_minutes INTEGER NOT NULL DEFAULT 180,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.subjects (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#6366F1',
  daily_goal_minutes INTEGER NOT NULL DEFAULT 60,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.study_sessions (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  topic TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'stopwatch' CHECK (mode IN ('stopwatch', 'pomodoro', 'manual')),
  duration_seconds INTEGER NOT NULL CHECK (duration_seconds > 0),
  started_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ NOT NULL,
  date_key TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.study_reminders (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  topic TEXT NOT NULL,
  time_hhmm TEXT NOT NULL,
  repeat_mode TEXT NOT NULL DEFAULT 'daily' CHECK (repeat_mode IN ('once', 'daily', 'weekdays', 'custom')),
  days_of_week INTEGER[] NOT NULL DEFAULT '{}',
  scheduled_date TEXT,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.daily_logs (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  date_key TEXT NOT NULL,
  what_i_learned TEXT NOT NULL DEFAULT '',
  key_takeaways TEXT[] NOT NULL DEFAULT '{}',
  mood TEXT NOT NULL DEFAULT 'good' CHECK (mood IN ('focused', 'good', 'tired', 'struggled')),
  focus_rating INTEGER NOT NULL DEFAULT 4 CHECK (focus_rating BETWEEN 1 AND 5),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, date_key)
);

CREATE TABLE IF NOT EXISTS public.plan_items (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  target_date TEXT NOT NULL,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  planned_minutes INTEGER NOT NULL DEFAULT 30,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Performance indexes for user-scoped queries & statistics
CREATE INDEX IF NOT EXISTS idx_subjects_user ON public.subjects (user_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_sessions_user_date ON public.study_sessions (user_id, date_key);
CREATE INDEX IF NOT EXISTS idx_sessions_user_started ON public.study_sessions (user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_user_subject ON public.study_sessions (user_id, subject_id);
CREATE INDEX IF NOT EXISTS idx_reminders_user_enabled ON public.study_reminders (user_id, enabled, time_hhmm);
CREATE INDEX IF NOT EXISTS idx_plans_user_date ON public.plan_items (user_id, target_date);
CREATE INDEX IF NOT EXISTS idx_logs_user_date ON public.daily_logs (user_id, date_key);

-- ============================================================================
-- SECURITY: Protect backend-managed tables from direct PostgREST client access
-- The Render Express backend connects via the privileged Postgres pooler role
-- and enforces per-user authorization on every query. Enabling RLS with no
-- permissive policies + revoking anon/authenticated grants ensures public.users
-- (including password_hash) and study tables cannot be queried via the
-- publishable key directly.
-- ============================================================================

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plan_items ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.users FROM anon, authenticated;
REVOKE ALL ON TABLE public.subjects FROM anon, authenticated;
REVOKE ALL ON TABLE public.study_sessions FROM anon, authenticated;
REVOKE ALL ON TABLE public.study_reminders FROM anon, authenticated;
REVOKE ALL ON TABLE public.daily_logs FROM anon, authenticated;
REVOKE ALL ON TABLE public.plan_items FROM anon, authenticated;
