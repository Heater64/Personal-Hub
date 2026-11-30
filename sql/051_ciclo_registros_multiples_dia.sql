-- ==========================================
-- 051_CICLO_REGISTROS_MULTIPLES_DIA.SQL
-- Permite más de un registro menstrual por persona y día.
-- No se ejecuta automáticamente contra Supabase.
-- ==========================================

ALTER TABLE public.cycle_daily_logs
  DROP CONSTRAINT IF EXISTS cycle_daily_logs_unique_day;

CREATE INDEX IF NOT EXISTS idx_cycle_logs_user_date_created
  ON public.cycle_daily_logs(user_id, log_date DESC, created_at DESC);

COMMENT ON TABLE public.cycle_daily_logs IS
  'Registros menstruales privados; puede haber varias entradas de una persona en el mismo día.';
