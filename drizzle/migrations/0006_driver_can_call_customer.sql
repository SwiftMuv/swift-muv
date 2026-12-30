DROP FUNCTION public.get_job_customer_name(uuid);

CREATE FUNCTION public.get_job_customer(_job_id uuid)
RETURNS TABLE(full_name text, phone text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    nullif(btrim(c.full_name), ''),
    CASE
      WHEN b.status <> 'cancelled'
       AND (j.status <> 'completed' OR j.completed_at > now() - interval '60 minutes')
      THEN nullif(btrim(c.phone), '')
    END
  FROM public.jobs j
  JOIN public.bookings b ON b.id = j.booking_id
  JOIN public.customer_profiles c ON c.user_id = b.customer_id
  WHERE j.id = _job_id AND j.driver_id = auth.uid();
$$;

REVOKE ALL ON FUNCTION public.get_job_customer(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_job_customer(uuid) TO authenticated;