DROP POLICY IF EXISTS "Drivers can view nearby pending bookings" ON public.bookings;
CREATE POLICY "Drivers can view nearby pending bookings"
ON public.bookings
FOR SELECT
TO authenticated
USING (
  status = 'pending'::public.booking_status
  AND public.has_role(auth.uid(), 'driver'::public.app_role)
  AND EXISTS (
    SELECT 1 FROM public.driver_profiles dp
    WHERE dp.user_id = auth.uid()
      AND dp.is_verified = true
      AND dp.verification_status = 'approved'::public.driver_verification_status
      AND dp.is_online = true
      AND (bookings.vehicle_category IS NULL OR dp.vehicle_category = bookings.vehicle_category)
  )
  AND public.driver_within_radius(auth.uid(), id, 20)
);

DROP POLICY IF EXISTS "Drivers can accept jobs" ON public.jobs;
CREATE POLICY "Drivers can accept jobs"
ON public.jobs
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = driver_id
  AND public.has_role(auth.uid(), 'driver'::public.app_role)
  AND EXISTS (
    SELECT 1 FROM public.driver_profiles dp
    WHERE dp.user_id = auth.uid()
      AND dp.is_verified = true
      AND dp.verification_status = 'approved'::public.driver_verification_status
  )
  AND EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.id = jobs.booking_id
      AND b.status = 'pending'::public.booking_status
  )
);

DROP POLICY IF EXISTS "Users view own notifications" ON public.notifications;
CREATE POLICY "Users view own notifications"
ON public.notifications
FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id
  AND (
    type <> 'new_job'
    OR EXISTS (
      SELECT 1 FROM public.driver_profiles dp
      WHERE dp.user_id = auth.uid()
        AND dp.is_verified = true
        AND dp.verification_status = 'approved'::public.driver_verification_status
    )
  )
);

CREATE OR REPLACE FUNCTION public.notify_booking_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.notifications (user_id, type, title, body, data)
    VALUES (NEW.customer_id, 'booking_receipt', 'Booking confirmed',
            'Your move from ' || NEW.pickup_address || ' to ' || NEW.dropoff_address || ' has been booked. Total: $' || NEW.total_price::text,
            jsonb_build_object('booking_id', NEW.id, 'total', NEW.total_price));
    IF NEW.status = 'pending' THEN
      INSERT INTO public.notifications (user_id, type, title, body, data)
      SELECT dp.user_id, 'new_job', 'New move request',
             'Pickup: ' || NEW.pickup_address || ' -> ' || NEW.dropoff_address,
             jsonb_build_object('booking_id', NEW.id, 'total', NEW.total_price, 'vehicle_category', NEW.vehicle_category)
      FROM public.driver_profiles dp
      WHERE dp.is_online IS TRUE
        AND dp.is_verified IS TRUE
        AND dp.verification_status = 'approved'::public.driver_verification_status
        AND (NEW.vehicle_category IS NULL OR dp.vehicle_category = NEW.vehicle_category);
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'completed' THEN
      INSERT INTO public.notifications (user_id, type, title, body, data)
      VALUES (NEW.customer_id, 'trip_complete', 'Your move is complete',
              'You have arrived at ' || NEW.dropoff_address || '. Final fare: $' || to_char(NEW.total_price, 'FM999999990.00'),
              jsonb_build_object('booking_id', NEW.id, 'total', NEW.total_price, 'receipt_url', '/receipt/' || NEW.id::text));
    ELSE
      INSERT INTO public.notifications (user_id, type, title, body, data)
      VALUES (NEW.customer_id, 'booking_status', 'Booking ' || NEW.status,
              'Your move status changed to ' || NEW.status,
              jsonb_build_object('booking_id', NEW.id, 'status', NEW.status));
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;