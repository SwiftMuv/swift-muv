CREATE TABLE public.driver_earning_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id uuid NOT NULL,
  job_id uuid REFERENCES public.jobs(id) ON DELETE SET NULL,
  kind text NOT NULL CHECK (kind IN ('job', 'tip')),
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  stripe_payment_intent_id text NOT NULL UNIQUE,
  stripe_charge_id text,
  stripe_transfer_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL ON public.driver_earning_entries FROM anon, authenticated;
GRANT SELECT ON public.driver_earning_entries TO authenticated;
GRANT ALL ON public.driver_earning_entries TO service_role;
ALTER TABLE public.driver_earning_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Drivers and admins view earning entries"
ON public.driver_earning_entries FOR SELECT TO authenticated
USING (driver_id = (SELECT auth.uid()) OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

CREATE INDEX driver_earning_entries_driver_idx ON public.driver_earning_entries (driver_id, created_at DESC);
CREATE INDEX driver_earning_entries_job_idx ON public.driver_earning_entries (job_id);
CREATE INDEX IF NOT EXISTS driver_payouts_driver_idx ON public.driver_payouts (driver_id, created_at DESC);

-- Earnings released before this ledger existed.
INSERT INTO public.driver_earning_entries (driver_id, job_id, kind, amount, stripe_payment_intent_id, stripe_transfer_id, created_at)
SELECT j.driver_id, j.id, 'job', j.driver_earnings, b.stripe_payment_intent_id, j.stripe_transfer_id, COALESCE(j.completed_at, j.created_at)
FROM public.jobs j JOIN public.bookings b ON b.id = j.booking_id
WHERE j.earnings_status = 'released' AND j.driver_earnings > 0 AND b.stripe_payment_intent_id IS NOT NULL
ON CONFLICT (stripe_payment_intent_id) DO NOTHING;

-- Records one customer payment for the job's driver, exactly once. Returns false when it was already recorded.
CREATE OR REPLACE FUNCTION public.record_driver_earning(
  _job_id uuid, _kind text, _amount numeric, _payment_intent_id text, _charge_id text, _platform_fee numeric DEFAULT 0
) RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  _driver uuid;
  _booking uuid;
  _existing_job uuid;
  _tip numeric;
BEGIN
  SELECT driver_id, booking_id INTO _driver, _booking FROM public.jobs WHERE id = _job_id FOR UPDATE;
  IF _driver IS NULL THEN RAISE EXCEPTION 'Job not found'; END IF;

  INSERT INTO public.driver_earning_entries (driver_id, job_id, kind, amount, stripe_payment_intent_id, stripe_charge_id)
  VALUES (_driver, _job_id, _kind, _amount, _payment_intent_id, _charge_id)
  ON CONFLICT (stripe_payment_intent_id) DO NOTHING;

  IF NOT FOUND THEN
    SELECT job_id INTO _existing_job FROM public.driver_earning_entries WHERE stripe_payment_intent_id = _payment_intent_id;
    IF _existing_job IS DISTINCT FROM _job_id THEN RAISE EXCEPTION 'Payment already used for another job'; END IF;
    RETURN false;
  END IF;

  IF _kind = 'job' THEN
    UPDATE public.jobs SET earnings_status = 'released', driver_earnings = _amount, platform_fee = _platform_fee WHERE id = _job_id;
  ELSE
    UPDATE public.jobs SET tip_amount = COALESCE(tip_amount, 0) + _amount WHERE id = _job_id RETURNING tip_amount INTO _tip;
    UPDATE public.bookings SET tip_amount = _tip WHERE id = _booking;
  END IF;
  RETURN true;
END;
$$;

-- Reserves a withdrawal against money already moved to the driver's payout account.
CREATE OR REPLACE FUNCTION public.reserve_driver_payout(_driver_id uuid, _amount numeric)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  _available numeric;
  _id uuid;
BEGIN
  IF _amount IS NULL OR _amount <= 0 OR _amount <> pg_catalog.round(_amount, 2) THEN RAISE EXCEPTION 'Invalid amount'; END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(_driver_id::text, 0));

  SELECT COALESCE((SELECT pg_catalog.sum(amount) FROM public.driver_earning_entries
                   WHERE driver_id = _driver_id AND stripe_transfer_id IS NOT NULL), 0)
       - COALESCE((SELECT pg_catalog.sum(amount) FROM public.driver_payouts
                   WHERE driver_id = _driver_id AND status IN ('pending', 'processing', 'paid')), 0)
    INTO _available;
  IF _amount > _available THEN RAISE EXCEPTION 'Insufficient balance'; END IF;

  INSERT INTO public.driver_payouts (driver_id, amount, status) VALUES (_driver_id, _amount, 'pending') RETURNING id INTO _id;
  RETURN _id;
END;
$$;

REVOKE ALL ON FUNCTION public.record_driver_earning(uuid, text, numeric, text, text, numeric) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reserve_driver_payout(uuid, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_driver_earning(uuid, text, numeric, text, text, numeric) TO service_role;
GRANT EXECUTE ON FUNCTION public.reserve_driver_payout(uuid, numeric) TO service_role;

-- The payment system saves the driver's Stripe account; drivers still cannot.
CREATE OR REPLACE FUNCTION public.prevent_driver_sensitive_updates()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() = 'service_role' OR public.has_role(auth.uid(), 'admin'::app_role) THEN
    RETURN NEW;
  END IF;
  IF NEW.is_verified IS DISTINCT FROM OLD.is_verified
     OR NEW.verification_status IS DISTINCT FROM OLD.verification_status
     OR NEW.background_check_status IS DISTINCT FROM OLD.background_check_status
     OR NEW.background_check_url IS DISTINCT FROM OLD.background_check_url
     OR NEW.stripe_connect_id IS DISTINCT FROM OLD.stripe_connect_id THEN
    RAISE EXCEPTION 'Drivers cannot modify verification or payout fields';
  END IF;
  RETURN NEW;
END;
$$;