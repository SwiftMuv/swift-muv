CREATE OR REPLACE FUNCTION public.get_job_customer_name(_job_id uuid)
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT nullif(btrim(c.full_name), '')
  FROM public.jobs j
  JOIN public.bookings b ON b.id = j.booking_id
  JOIN public.customer_profiles c ON c.user_id = b.customer_id
  WHERE j.id = _job_id AND j.driver_id = auth.uid();
$$;

REVOKE ALL ON FUNCTION public.get_job_customer_name(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_job_customer_name(uuid) TO authenticated;