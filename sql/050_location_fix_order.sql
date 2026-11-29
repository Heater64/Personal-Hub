-- PENDIENTE de aplicar: no se ejecuta sobre servicios remotos desde esta tarea.
-- Aplicar después de 029_pareja_ubicacion.sql. No altera políticas RLS ni permisos.
-- Web y Android escriben la misma fila. Un latido con GPS antiguo puede llegar
-- después de un fix nuevo: conserva este último y actualiza batería/red/envío.

BEGIN;

CREATE OR REPLACE FUNCTION public.keep_latest_couple_location_fix()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  gps_key text;
BEGIN
  -- No recuperar datos retirados ni sustituir un cambio de privacidad/precisión.
  IF NEW.data->>'sharing' = 'false' OR OLD.data->>'sharing' = 'false'
     OR NEW.location_at IS NULL OR OLD.location_at IS NULL
     OR NEW.location_at >= OLD.location_at
     OR jsonb_typeof(NEW.data->'lat') IS DISTINCT FROM 'number'
     OR jsonb_typeof(NEW.data->'lng') IS DISTINCT FROM 'number'
     OR jsonb_typeof(OLD.data->'lat') IS DISTINCT FROM 'number'
     OR jsonb_typeof(OLD.data->'lng') IS DISTINCT FROM 'number'
     OR (NEW.data->>'location_precision' = 'approximate'
         AND OLD.data->>'location_precision' IS DISTINCT FROM 'approximate') THEN
    RETURN NEW;
  END IF;

  NEW.location_at := OLD.location_at;
  NEW.data := jsonb_set(jsonb_set(NEW.data, '{lat}', OLD.data->'lat'), '{lng}', OLD.data->'lng');
  NEW.data := jsonb_set(NEW.data, '{location_at}', to_jsonb(OLD.location_at));

  -- Un campo opcional omitido o nulo puede expresar que ya no se comparte.
  -- No lo resucites. Tampoco asocies la precisión/velocidad del fix descartado.
  FOREACH gps_key IN ARRAY ARRAY['accuracy', 'speed', 'location_precision'] LOOP
    IF NEW.data ? gps_key AND NEW.data->gps_key <> 'null'::jsonb THEN
      IF OLD.data ? gps_key THEN
        NEW.data := jsonb_set(NEW.data, ARRAY[gps_key], OLD.data->gps_key);
      ELSE
        NEW.data := NEW.data - gps_key;
      END IF;
    END IF;
  END LOOP;
  IF NEW.data ? 'location_age_ms' AND NEW.data->'location_age_ms' <> 'null'::jsonb THEN
    NEW.data := jsonb_set(NEW.data, '{location_age_ms}',
      to_jsonb(GREATEST(0, floor(extract(epoch FROM (NEW.sent_at - OLD.location_at)) * 1000))));
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS couple_locations_keep_latest_fix ON public.couple_locations;
CREATE TRIGGER couple_locations_keep_latest_fix
BEFORE UPDATE ON public.couple_locations
FOR EACH ROW EXECUTE FUNCTION public.keep_latest_couple_location_fix();

COMMIT;

-- Reversión de esquema (no borra datos):
-- DROP TRIGGER IF EXISTS couple_locations_keep_latest_fix ON public.couple_locations;
-- DROP FUNCTION IF EXISTS public.keep_latest_couple_location_fix();
