-- Planes: colección compartida de ideas, programaciones y recuerdos.
-- No aplicar automáticamente: revisar y ejecutar en Supabase siguiendo sql/README.md.
BEGIN;

CREATE TABLE IF NOT EXISTS public.couple_plan_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL DEFAULT public.current_couple_id() REFERENCES public.couples,
  author_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users ON DELETE CASCADE,
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 60),
  icon text NOT NULL DEFAULT 'spark' CHECK (length(icon) BETWEEN 1 AND 40),
  color text NOT NULL DEFAULT 'coral' CHECK (length(color) BETWEEN 1 AND 40),
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (couple_id, name)
);

CREATE TABLE IF NOT EXISTS public.couple_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id uuid NOT NULL DEFAULT public.current_couple_id() REFERENCES public.couples,
  author_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users ON DELETE CASCADE,
  category_id text NOT NULL DEFAULT 'sin-clasificar' CHECK (length(trim(category_id)) BETWEEN 1 AND 80),
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 140),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 4000),
  source_url text NOT NULL DEFAULT '' CHECK (length(source_url) <= 2000),
  source_platform text CHECK (source_platform IS NULL OR source_platform IN ('tiktok','instagram','youtube','web')),
  cover_url text NOT NULL DEFAULT '' CHECK (length(cover_url) <= 2000),
  budget_cents integer CHECK (budget_cents IS NULL OR budget_cents >= 0),
  duration_minutes integer CHECK (duration_minutes IS NULL OR duration_minutes > 0),
  location text NOT NULL DEFAULT '' CHECK (length(location) <= 200),
  place_type text CHECK (place_type IS NULL OR place_type IN ('casa','fuera')),
  planned_day date,
  status text NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente','planeada','realizada')),
  is_favorite boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  memory_text text NOT NULL DEFAULT '' CHECK (length(memory_text) <= 4000),
  memory_media jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(memory_media) = 'array'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  removed_at timestamptz,
  CHECK (status <> 'planeada' OR planned_day IS NOT NULL),
  CHECK (status <> 'realizada' OR completed_at IS NOT NULL)
);

CREATE UNIQUE INDEX IF NOT EXISTS couple_plans_source_url
  ON public.couple_plans(couple_id, source_url)
  WHERE source_url <> '' AND removed_at IS NULL;
CREATE INDEX IF NOT EXISTS couple_plans_collection
  ON public.couple_plans(couple_id, status, planned_day, created_at DESC)
  WHERE removed_at IS NULL;
CREATE INDEX IF NOT EXISTS couple_plan_categories_order
  ON public.couple_plan_categories(couple_id, sort_order, name);

ALTER TABLE public.couple_plan_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.couple_plans ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.couple_plan_categories, public.couple_plans FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.couple_plan_categories TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.couple_plans TO authenticated;
GRANT ALL ON public.couple_plan_categories, public.couple_plans TO service_role;

DROP POLICY IF EXISTS couple_plan_categories_read ON public.couple_plan_categories;
CREATE POLICY couple_plan_categories_read ON public.couple_plan_categories FOR SELECT TO authenticated
  USING (public.is_enabled() AND couple_id = public.current_couple_id());
DROP POLICY IF EXISTS couple_plan_categories_write ON public.couple_plan_categories;
CREATE POLICY couple_plan_categories_write ON public.couple_plan_categories FOR ALL TO authenticated
  USING (public.is_enabled() AND couple_id = public.current_couple_id())
  WITH CHECK (public.is_enabled() AND couple_id = public.current_couple_id() AND author_id = auth.uid());

DROP POLICY IF EXISTS couple_plans_read ON public.couple_plans;
CREATE POLICY couple_plans_read ON public.couple_plans FOR SELECT TO authenticated
  USING (public.is_enabled() AND couple_id = public.current_couple_id() AND removed_at IS NULL);
DROP POLICY IF EXISTS couple_plans_insert ON public.couple_plans;
CREATE POLICY couple_plans_insert ON public.couple_plans FOR INSERT TO authenticated
  WITH CHECK (public.is_enabled() AND couple_id = public.current_couple_id() AND author_id = auth.uid());
DROP POLICY IF EXISTS couple_plans_update ON public.couple_plans;
CREATE POLICY couple_plans_update ON public.couple_plans FOR UPDATE TO authenticated
  USING (public.is_enabled() AND couple_id = public.current_couple_id())
  WITH CHECK (public.is_enabled() AND couple_id = public.current_couple_id());
DROP POLICY IF EXISTS couple_plans_delete ON public.couple_plans;
CREATE POLICY couple_plans_delete ON public.couple_plans FOR DELETE TO authenticated
  USING (public.is_enabled() AND couple_id = public.current_couple_id());

CREATE OR REPLACE FUNCTION public.couple_plan_category_timestamp() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
  NEW.updated_at = clock_timestamp();
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.couple_plan_timestamp() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
  NEW.updated_at = clock_timestamp();
  IF NEW.status = 'planeada' AND NEW.planned_day IS NULL THEN
    RAISE EXCEPTION 'A planeada plan needs a date';
  END IF;
  IF NEW.status = 'realizada' AND NEW.completed_at IS NULL THEN
    NEW.completed_at = clock_timestamp();
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS couple_plan_categories_timestamp ON public.couple_plan_categories;
CREATE TRIGGER couple_plan_categories_timestamp BEFORE UPDATE ON public.couple_plan_categories
  FOR EACH ROW EXECUTE FUNCTION public.couple_plan_category_timestamp();
DROP TRIGGER IF EXISTS couple_plans_timestamp ON public.couple_plans;
CREATE TRIGGER couple_plans_timestamp BEFORE INSERT OR UPDATE ON public.couple_plans
  FOR EACH ROW EXECUTE FUNCTION public.couple_plan_timestamp();

-- Realtime es opcional: en instalaciones que lo tengan creado, publica los
-- cambios para que las dos sesiones actualicen Planes sin recargar.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'couple_plans') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.couple_plans;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'couple_plan_categories') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.couple_plan_categories;
    END IF;
  END IF;
END $$;

COMMIT;
