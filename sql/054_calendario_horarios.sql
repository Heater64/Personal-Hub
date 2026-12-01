-- Horarios personales/compartidos y disponibilidad. Revisar y aplicar
-- explícitamente en Supabase; este archivo no se ejecuta desde el cliente.
BEGIN;

CREATE TABLE IF NOT EXISTS public.schedule_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL DEFAULT public.current_couple_id() REFERENCES public.couples,
  author_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users ON DELETE CASCADE,
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 60),
  color text NOT NULL DEFAULT 'coral' CHECK (length(color) BETWEEN 1 AND 40),
  icon text NOT NULL DEFAULT 'calendar' CHECK (length(icon) BETWEEN 1 AND 40),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (couple_id, name)
);

CREATE TABLE IF NOT EXISTS public.schedule_seasons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL DEFAULT public.current_couple_id() REFERENCES public.couples,
  author_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users ON DELETE CASCADE,
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 100),
  starts_on date NOT NULL,
  ends_on date NOT NULL CHECK (ends_on >= starts_on),
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL DEFAULT public.current_couple_id() REFERENCES public.couples,
  author_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users ON DELETE CASCADE,
  season_id uuid REFERENCES public.schedule_seasons ON DELETE SET NULL,
  category_id text NOT NULL DEFAULT 'otros' CHECK (length(trim(category_id)) BETWEEN 1 AND 80),
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 140),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 4000),
  weekday smallint NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  start_time time NOT NULL,
  end_time time NOT NULL CHECK (end_time > start_time),
  timezone text NOT NULL DEFAULT 'Europe/Madrid' CHECK (length(timezone) BETWEEN 1 AND 64),
  starts_on date NOT NULL,
  ends_on date CHECK (ends_on IS NULL OR ends_on >= starts_on),
  recurrence text NOT NULL DEFAULT 'weekly' CHECK (recurrence IN ('once','daily','weekly','biweekly','custom')),
  recurrence_days smallint[] NOT NULL DEFAULT '{}',
  week_pattern text NOT NULL DEFAULT 'all' CHECK (week_pattern IN ('all','a','b')),
  reference_date date NOT NULL,
  visibility text NOT NULL DEFAULT 'private' CHECK (visibility IN ('private','busy','details')),
  color text NOT NULL DEFAULT 'coral' CHECK (length(color) BETWEEN 1 AND 40),
  icon text NOT NULL DEFAULT 'calendar' CHECK (length(icon) BETWEEN 1 AND 40),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  removed_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.schedule_exceptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  schedule_id uuid NOT NULL REFERENCES public.schedules ON DELETE CASCADE,
  couple_id uuid NOT NULL DEFAULT public.current_couple_id() REFERENCES public.couples,
  author_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users ON DELETE CASCADE,
  day date NOT NULL,
  kind text NOT NULL CHECK (kind IN ('cancelled','moved','extra')),
  start_time time,
  end_time time,
  title text CHECK (title IS NULL OR length(title) <= 140),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (schedule_id, day)
);

CREATE TABLE IF NOT EXISTS public.schedule_availability (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL DEFAULT public.current_couple_id() REFERENCES public.couples,
  author_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users ON DELETE CASCADE,
  day date NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL CHECK (end_time > start_time),
  status text NOT NULL CHECK (status IN ('available','unavailable')),
  note text NOT NULL DEFAULT '' CHECK (length(note) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS schedules_range ON public.schedules(couple_id, starts_on, ends_on) WHERE removed_at IS NULL;
CREATE INDEX IF NOT EXISTS schedule_exceptions_day ON public.schedule_exceptions(couple_id, day);
CREATE INDEX IF NOT EXISTS schedule_availability_day ON public.schedule_availability(couple_id, day);

ALTER TABLE public.schedule_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schedule_seasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schedule_exceptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schedule_availability ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.schedule_categories, public.schedule_seasons, public.schedules, public.schedule_exceptions, public.schedule_availability FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.schedule_categories, public.schedule_seasons, public.schedules, public.schedule_exceptions, public.schedule_availability TO authenticated;
GRANT ALL ON public.schedule_categories, public.schedule_seasons, public.schedules, public.schedule_exceptions, public.schedule_availability TO service_role;

DROP POLICY IF EXISTS schedule_categories_access ON public.schedule_categories;
CREATE POLICY schedule_categories_access ON public.schedule_categories FOR ALL TO authenticated
  USING (public.is_enabled() AND couple_id = public.current_couple_id())
  WITH CHECK (public.is_enabled() AND couple_id = public.current_couple_id() AND author_id = auth.uid());

DROP POLICY IF EXISTS schedule_seasons_access ON public.schedule_seasons;
CREATE POLICY schedule_seasons_access ON public.schedule_seasons FOR ALL TO authenticated
  USING (public.is_enabled() AND couple_id = public.current_couple_id() AND (author_id = auth.uid() OR archived_at IS NULL))
  WITH CHECK (public.is_enabled() AND couple_id = public.current_couple_id() AND author_id = auth.uid());

DROP POLICY IF EXISTS schedules_read ON public.schedules;
CREATE POLICY schedules_read ON public.schedules FOR SELECT TO authenticated
  USING (public.is_enabled() AND couple_id = public.current_couple_id() AND removed_at IS NULL AND (author_id = auth.uid() OR visibility <> 'private'));
DROP POLICY IF EXISTS schedules_write ON public.schedules;
CREATE POLICY schedules_write ON public.schedules FOR INSERT TO authenticated
  WITH CHECK (public.is_enabled() AND couple_id = public.current_couple_id() AND author_id = auth.uid());
DROP POLICY IF EXISTS schedules_update ON public.schedules;
CREATE POLICY schedules_update ON public.schedules FOR UPDATE TO authenticated
  USING (public.is_enabled() AND couple_id = public.current_couple_id() AND author_id = auth.uid())
  WITH CHECK (public.is_enabled() AND couple_id = public.current_couple_id() AND author_id = auth.uid());
DROP POLICY IF EXISTS schedules_delete ON public.schedules;
CREATE POLICY schedules_delete ON public.schedules FOR DELETE TO authenticated
  USING (public.is_enabled() AND couple_id = public.current_couple_id() AND author_id = auth.uid());

DROP POLICY IF EXISTS schedule_exceptions_access ON public.schedule_exceptions;
CREATE POLICY schedule_exceptions_access ON public.schedule_exceptions FOR ALL TO authenticated
  USING (public.is_enabled() AND couple_id = public.current_couple_id() AND author_id = auth.uid())
  WITH CHECK (public.is_enabled() AND couple_id = public.current_couple_id() AND author_id = auth.uid());

DROP POLICY IF EXISTS schedule_availability_access ON public.schedule_availability;
CREATE POLICY schedule_availability_access ON public.schedule_availability FOR ALL TO authenticated
  USING (public.is_enabled() AND couple_id = public.current_couple_id() AND author_id = auth.uid())
  WITH CHECK (public.is_enabled() AND couple_id = public.current_couple_id() AND author_id = auth.uid());

CREATE OR REPLACE FUNCTION public.visible_schedule_items()
RETURNS TABLE (
  id uuid, author_id uuid, season_id uuid, category_id text, title text,
  description text, weekday smallint, start_time time, end_time time,
  timezone text, starts_on date, ends_on date, recurrence text,
  recurrence_days smallint[], week_pattern text, reference_date date,
  visibility text, color text, icon text, created_at timestamptz, updated_at timestamptz
)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT s.id, s.author_id, s.season_id, s.category_id,
    CASE WHEN s.author_id = auth.uid() OR s.visibility = 'details' THEN s.title ELSE 'Ocupado' END,
    CASE WHEN s.author_id = auth.uid() OR s.visibility = 'details' THEN s.description ELSE '' END,
    s.weekday, s.start_time, s.end_time, s.timezone, s.starts_on, s.ends_on,
    s.recurrence, s.recurrence_days, s.week_pattern, s.reference_date,
    s.visibility, s.color, s.icon, s.created_at, s.updated_at
  FROM public.schedules s
  WHERE public.is_enabled() AND s.couple_id = public.current_couple_id()
    AND s.removed_at IS NULL AND (s.author_id = auth.uid() OR s.visibility <> 'private');
$$;
REVOKE ALL ON FUNCTION public.visible_schedule_items() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.visible_schedule_items() TO authenticated;

CREATE OR REPLACE FUNCTION public.schedule_timestamp() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = clock_timestamp(); RETURN NEW; END $$;
DROP TRIGGER IF EXISTS schedule_categories_timestamp ON public.schedule_categories;
CREATE TRIGGER schedule_categories_timestamp BEFORE UPDATE ON public.schedule_categories FOR EACH ROW EXECUTE FUNCTION public.schedule_timestamp();
DROP TRIGGER IF EXISTS schedule_seasons_timestamp ON public.schedule_seasons;
CREATE TRIGGER schedule_seasons_timestamp BEFORE UPDATE ON public.schedule_seasons FOR EACH ROW EXECUTE FUNCTION public.schedule_timestamp();
DROP TRIGGER IF EXISTS schedules_timestamp ON public.schedules;
CREATE TRIGGER schedules_timestamp BEFORE UPDATE ON public.schedules FOR EACH ROW EXECUTE FUNCTION public.schedule_timestamp();
DROP TRIGGER IF EXISTS schedule_availability_timestamp ON public.schedule_availability;
CREATE TRIGGER schedule_availability_timestamp BEFORE UPDATE ON public.schedule_availability FOR EACH ROW EXECUTE FUNCTION public.schedule_timestamp();

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.schedules;
  END IF;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

COMMIT;
