-- Baseline for user_preferences. The table was originally created in the
-- Supabase dashboard, so the repo could not rebuild the database without it.
-- Column names and types match the live table. The live defaults and
-- constraints could not be read, so those are inferred from how the app uses
-- the table (it upserts on user_id, hence UNIQUE).
--
-- No-op on the live database, where the table already exists.
-- Policies are created by 20260210_fix_rls_performance.sql.

CREATE TABLE IF NOT EXISTS public.user_preferences (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID        NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  tempo          INTEGER     NOT NULL,
  time_signature JSONB       NOT NULL,
  subdivision    TEXT        NOT NULL,
  accents        JSONB       NOT NULL DEFAULT '[]',
  volume         NUMERIC     NOT NULL DEFAULT 1.0,
  muted          BOOLEAN     NOT NULL DEFAULT FALSE,
  sound_id       TEXT        NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
