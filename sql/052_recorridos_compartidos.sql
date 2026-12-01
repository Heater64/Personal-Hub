-- 052_RECORRIDOS_COMPARTIDOS.SQL
-- Recorridos finales compartidos voluntariamente. Los borradores permanecen
-- en el almacenamiento privado de Android y no llegan a Supabase.
-- No ejecutar remotamente sin revisar la migración y sus políticas.

BEGIN;

CREATE TABLE IF NOT EXISTS public.couple_trips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_id TEXT NOT NULL CHECK (length(trim(client_id)) BETWEEN 1 AND 80),
  started_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ NOT NULL,
  duration_s INTEGER NOT NULL CHECK (duration_s >= 0),
  distance_m INTEGER NOT NULL CHECK (distance_m >= 0),
  points JSONB NOT NULL DEFAULT '[]'::jsonb,
  point_count INTEGER NOT NULL DEFAULT 0 CHECK (point_count >= 0),
  precision_mode TEXT NOT NULL DEFAULT 'precise' CHECK (precision_mode IN ('precise')),
  shared_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  notification_sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  UNIQUE (owner_id, client_id),
  CHECK (ended_at >= started_at),
  CHECK (jsonb_typeof(points) = 'array')
);

CREATE INDEX IF NOT EXISTS couple_trips_member_shared_idx
  ON public.couple_trips(couple_id, shared_at DESC)
  WHERE deleted_at IS NULL;

ALTER TABLE public.couple_trips ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.couple_trips FROM PUBLIC, anon;
GRANT SELECT ON public.couple_trips TO authenticated;
GRANT ALL ON public.couple_trips TO service_role;

DROP POLICY IF EXISTS couple_trips_select_member ON public.couple_trips;
CREATE POLICY couple_trips_select_member ON public.couple_trips FOR SELECT TO authenticated
  USING (public.is_enabled() AND couple_id = public.current_couple_id() AND deleted_at IS NULL);

DROP POLICY IF EXISTS couple_trips_insert_owner ON public.couple_trips;
CREATE POLICY couple_trips_insert_owner ON public.couple_trips FOR INSERT TO authenticated
  WITH CHECK (public.is_enabled() AND couple_id = public.current_couple_id() AND owner_id = auth.uid());

DROP POLICY IF EXISTS couple_trips_delete_owner ON public.couple_trips;
CREATE POLICY couple_trips_delete_owner ON public.couple_trips FOR DELETE TO authenticated
  USING (public.is_enabled() AND couple_id = public.current_couple_id() AND owner_id = auth.uid());

COMMIT;

-- Reversión sin borrar datos: DROP POLICY ...; DROP TABLE ...;
