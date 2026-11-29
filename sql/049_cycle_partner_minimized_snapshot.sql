-- 049_CYCLE_PARTNER_MINIMIZED_SNAPSHOT.SQL
-- Devuelve los datos derivados del ciclo sin enviar al cliente las fechas
-- originales de menstruación salvo que el campo `period` esté autorizado.
-- ==========================================

ALTER TABLE public.cycle_sharing
  ADD COLUMN IF NOT EXISTS cycle_notifications_enabled BOOLEAN NOT NULL DEFAULT FALSE;

DROP FUNCTION IF EXISTS public.cycle_partner_snapshot();

CREATE OR REPLACE FUNCTION public.cycle_partner_snapshot()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_me UUID := auth.uid();
  v_sharing public.cycle_sharing;
  v_fields TEXT[];
  v_starts DATE[] := ARRAY[]::DATE[];
  v_settings public.cycle_settings;
  v_periods JSONB := NULL;
  v_logs JSONB := NULL;
  v_stats JSONB := NULL;
  v_cycle JSONB := NULL;
  v_today DATE := CURRENT_DATE;
  v_last DATE;
  v_avg_cycle INTEGER := 28;
  v_avg_period INTEGER := 5;
  v_luteal INTEGER := 14;
  v_length INTEGER;
  v_weighted NUMERIC := 0;
  v_weight_total NUMERIC := 0;
  v_period_total NUMERIC := 0;
  v_period_count INTEGER := 0;
  v_cycle_day INTEGER;
  v_raw_next DATE;
  v_next DATE;
  v_days_late INTEGER := 0;
  v_cycles_ahead INTEGER := 0;
  v_current_ovulation DATE;
  v_to_ovulation INTEGER;
  v_phase_id TEXT := 'none';
  v_phase_label TEXT := 'Sin datos';
  v_phase_hint TEXT := 'Aún no hay una fecha de inicio para mostrar el estado del ciclo.';
  v_has_registered_period BOOLEAN := FALSE;
  v_stats_period_count INTEGER := 0;
  i INTEGER;
BEGIN
  IF v_me IS NULL OR NOT public.is_enabled() THEN
    RETURN jsonb_build_object('shared', FALSE);
  END IF;

  SELECT * INTO v_sharing
    FROM public.cycle_sharing
   WHERE partner_id = v_me
     AND sharing_enabled = TRUE
   LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('shared', FALSE);
  END IF;

  v_fields := COALESCE(v_sharing.shared_fields, '{}'::TEXT[]);

  -- El servidor calcula los valores permitidos. Las fechas de inicio/fin
  -- solo se incluyen abajo cuando la dueña autorizó explícitamente `period`.
  IF v_fields && ARRAY['next_period', 'cycle_status', 'cycle_day', 'stats']::TEXT[] THEN
    SELECT * INTO v_settings
      FROM public.cycle_settings
     WHERE user_id = v_sharing.owner_id;

    v_avg_cycle := COALESCE(v_settings.avg_cycle_length, 28);
    v_avg_period := COALESCE(v_settings.avg_period_length, 5);
    v_luteal := COALESCE(v_settings.luteal_phase_length, 14);

    SELECT COALESCE(array_agg(start_date ORDER BY start_date DESC), ARRAY[]::DATE[])
      INTO v_starts
      FROM (
        SELECT start_date
          FROM public.cycle_periods
         WHERE user_id = v_sharing.owner_id
         ORDER BY start_date DESC
         LIMIT 8
      ) recent;

    IF COALESCE(array_length(v_starts, 1), 0) > 0 THEN
      v_last := v_starts[1];
      IF v_today >= v_last THEN
        v_cycle_day := v_today - v_last + 1;
      END IF;

      IF array_length(v_starts, 1) > 1 THEN
        FOR i IN 1..array_length(v_starts, 1) - 1 LOOP
          v_length := v_starts[i] - v_starts[i + 1];
          IF v_length BETWEEN 15 AND 90 THEN
            v_weighted := v_weighted + (v_length * power(0.75::NUMERIC, i - 1));
            v_weight_total := v_weight_total + power(0.75::NUMERIC, i - 1);
          END IF;
        END LOOP;
      END IF;
      IF v_weight_total > 0 THEN
        v_avg_cycle := round(v_weighted / v_weight_total)::INTEGER;
      END IF;

      SELECT COALESCE(sum(duration), 0), count(duration)
        INTO v_period_total, v_period_count
        FROM (
          SELECT CASE
                   WHEN end_date IS NOT NULL AND end_date >= start_date
                     THEN end_date - start_date + 1
                   WHEN end_date IS NULL AND v_today >= start_date
                     THEN v_today - start_date + 1
                 END AS duration
            FROM public.cycle_periods
           WHERE user_id = v_sharing.owner_id
           ORDER BY start_date DESC
           LIMIT 8
        ) durations
       WHERE duration BETWEEN 1 AND 20;
      IF v_period_count > 0 THEN
        v_avg_period := round(v_period_total / v_period_count)::INTEGER;
      END IF;

      v_raw_next := v_last + v_avg_cycle;
      v_next := v_raw_next;
      WHILE v_next < v_today AND v_cycles_ahead < 24 LOOP
        v_next := v_next + v_avg_cycle;
        v_cycles_ahead := v_cycles_ahead + 1;
      END LOOP;
      v_days_late := greatest(v_today - v_raw_next, 0);

      SELECT EXISTS (
        SELECT 1 FROM public.cycle_periods p
         WHERE p.user_id = v_sharing.owner_id
           AND p.start_date <= v_today
           AND (p.end_date IS NULL OR p.end_date >= v_today)
      ) INTO v_has_registered_period;

      IF v_cycle_day IS NOT NULL AND v_cycle_day <= v_avg_period THEN
        IF v_has_registered_period THEN
          v_phase_id := 'menstrual';
          v_phase_label := 'Menstruación registrada';
          v_phase_hint := 'La fecha de hoy pertenece a un periodo que ella ha registrado.';
        ELSE
          v_phase_id := 'menstrual';
          v_phase_label := 'Menstruación estimada';
          v_phase_hint := 'El día coincide con la duración media estimada; no es un registro confirmado.';
        END IF;
      ELSE
        v_current_ovulation := v_last + v_avg_cycle - v_luteal;
        v_to_ovulation := v_today - v_current_ovulation;
        IF v_to_ovulation BETWEEN -1 AND 1 THEN
          v_phase_id := 'ovulation';
          v_phase_label := 'Ovulación estimada';
          v_phase_hint := 'Es una estimación del calendario, no confirma ovulación ni fertilidad.';
        ELSIF v_to_ovulation BETWEEN -5 AND -2 THEN
          v_phase_id := 'fertile';
          v_phase_label := 'Ventana fértil estimada';
          v_phase_hint := 'Es una estimación y no sirve como método anticonceptivo.';
        ELSIF v_to_ovulation > 1 THEN
          v_phase_id := 'luteal';
          v_phase_label := 'Fase lútea estimada';
          v_phase_hint := 'Fase calculada a partir de la duración habitual que tiene configurada.';
        ELSE
          v_phase_id := 'follicular';
          v_phase_label := 'Fase folicular estimada';
          v_phase_hint := 'Fase calculada entre el sangrado registrado y la ovulación estimada.';
        END IF;
      END IF;
    END IF;

    v_cycle := jsonb_strip_nulls(jsonb_build_object(
      'nextStart', CASE WHEN 'next_period' = ANY(v_fields) THEN v_next END,
      'daysUntilNext', CASE WHEN 'next_period' = ANY(v_fields) AND v_next IS NOT NULL THEN v_next - v_today END,
      'daysLate', CASE WHEN 'next_period' = ANY(v_fields) THEN v_days_late END,
      'isOverdue', CASE WHEN 'next_period' = ANY(v_fields) THEN v_days_late > 0 END,
      'phase', CASE WHEN 'cycle_status' = ANY(v_fields) THEN jsonb_build_object('id', v_phase_id, 'label', v_phase_label, 'hint', v_phase_hint) END,
      'cycleDay', CASE WHEN 'cycle_day' = ANY(v_fields) THEN v_cycle_day END
    ));

    IF 'stats' = ANY(v_fields) THEN
      SELECT count(*) INTO v_stats_period_count
        FROM public.cycle_periods p
       WHERE p.user_id = v_sharing.owner_id;
      v_stats := jsonb_build_object(
        'periods', v_stats_period_count,
        'avg_cycle_length', v_avg_cycle,
        'avg_period_length', v_avg_period
      );
    END IF;
  END IF;

  IF 'period' = ANY(v_fields) THEN
    SELECT COALESCE(jsonb_agg(item ORDER BY (item->>'start_date') DESC), '[]'::JSONB)
      INTO v_periods
      FROM (
        SELECT jsonb_build_object('start_date', p.start_date, 'end_date', p.end_date) AS item
          FROM public.cycle_periods p
         WHERE p.user_id = v_sharing.owner_id
         ORDER BY p.start_date DESC
         LIMIT 5
      ) recent_periods;
  END IF;

  IF v_fields && ARRAY['symptoms', 'mood', 'notes', 'period', 'sleep_quality']::TEXT[] THEN
    SELECT COALESCE(jsonb_agg(item ORDER BY (item->>'log_date') DESC), '[]'::JSONB)
      INTO v_logs
      FROM (
        SELECT jsonb_build_object(
                 'log_date', l.log_date,
                 'symptoms', CASE WHEN 'symptoms' = ANY(v_fields) THEN to_jsonb(l.symptoms) ELSE '[]'::JSONB END,
                 'mood', CASE WHEN 'mood' = ANY(v_fields) THEN to_jsonb(l.mood) ELSE '[]'::JSONB END,
                 'notes', CASE WHEN 'notes' = ANY(v_fields) THEN to_jsonb(l.notes) ELSE '""'::JSONB END,
                 'flow', CASE WHEN 'period' = ANY(v_fields) THEN to_jsonb(l.flow) ELSE 'null'::JSONB END,
                 'spotting', CASE WHEN 'period' = ANY(v_fields) THEN to_jsonb(l.spotting) ELSE 'false'::JSONB END,
                 'sleep_quality', CASE WHEN 'sleep_quality' = ANY(v_fields) THEN to_jsonb(l.sleep_quality) ELSE 'null'::JSONB END
               ) AS item
          FROM public.cycle_daily_logs l
         WHERE l.user_id = v_sharing.owner_id
           AND l.log_date >= (v_today - INTERVAL '120 days')::DATE
           AND (
             ('symptoms' = ANY(v_fields) AND cardinality(l.symptoms) > 0) OR
             ('mood' = ANY(v_fields) AND cardinality(l.mood) > 0) OR
             ('notes' = ANY(v_fields) AND l.notes <> '') OR
             ('period' = ANY(v_fields) AND (l.flow IS NOT NULL OR l.spotting)) OR
             ('sleep_quality' = ANY(v_fields) AND l.sleep_quality IS NOT NULL)
           )
         ORDER BY l.log_date DESC
         LIMIT 120
      ) recent_logs;
  END IF;

  RETURN jsonb_build_object(
    'shared', TRUE,
    'fields', to_jsonb(v_fields),
    'support_message', v_sharing.support_message,
    'cycle', v_cycle,
    'periods', v_periods,
    'logs', v_logs,
    'stats', v_stats,
    'updated_at', v_sharing.updated_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.cycle_partner_snapshot() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.cycle_partner_snapshot() FROM anon;
GRANT EXECUTE ON FUNCTION public.cycle_partner_snapshot() TO authenticated, service_role;
