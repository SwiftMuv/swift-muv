DROP POLICY IF EXISTS "Admins view all jobs" ON public.jobs;
CREATE POLICY "Admins view all jobs"
ON public.jobs
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE INDEX IF NOT EXISTS idx_jobs_completed_at
ON public.jobs (completed_at)
WHERE status = 'completed';

CREATE OR REPLACE FUNCTION public.get_admin_weekly_move_summary()
RETURNS TABLE (
  week_start date,
  completed_moves bigint,
  platform_fees numeric
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT
    (pg_catalog.date_trunc('week', j.completed_at AT TIME ZONE 'UTC'))::date AS week_start,
    pg_catalog.count(*)::bigint AS completed_moves,
    COALESCE(pg_catalog.sum(j.platform_fee), 0)::numeric AS platform_fees
  FROM public.jobs AS j
  WHERE j.status = 'completed'
    AND j.completed_at IS NOT NULL
    AND public.has_role(auth.uid(), 'admin'::public.app_role)
  GROUP BY 1
  ORDER BY 1 DESC;
$$;

REVOKE ALL ON FUNCTION public.get_admin_weekly_move_summary() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_admin_weekly_move_summary() TO authenticated;