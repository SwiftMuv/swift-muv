ALTER TABLE public.driver_profiles
  ADD COLUMN IF NOT EXISTS first_name text,
  ADD COLUMN IF NOT EXISTS last_name text,
  ADD COLUMN IF NOT EXISTS vehicle_size text,
  ADD COLUMN IF NOT EXISTS vehicle_rear_photo_url text,
  ADD COLUMN IF NOT EXISTS vehicle_side_photo_url text,
  ADD COLUMN IF NOT EXISTS license_number text,
  ADD COLUMN IF NOT EXISTS license_issued_on date,
  ADD COLUMN IF NOT EXISTS license_expires_on date,
  ADD COLUMN IF NOT EXISTS license_country text;

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _role app_role;
  _requested text;
  m jsonb := NEW.raw_user_meta_data;
  _cat vehicle_category;
BEGIN
  _requested := m->>'role';
  _role := CASE WHEN _requested = 'driver' THEN 'driver'::app_role ELSE 'customer'::app_role END;
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, _role);
  IF _role = 'customer' THEN
    INSERT INTO public.customer_profiles (user_id, full_name, phone, address, city, province, country, postal_code)
    VALUES (NEW.id, m->>'full_name', m->>'phone', m->>'address', m->>'city', m->>'province', m->>'country', m->>'postal_code');
  ELSIF _role = 'driver' THEN
    BEGIN
      _cat := NULLIF(m->>'vehicle_category','')::vehicle_category;
    EXCEPTION WHEN others THEN _cat := NULL;
    END;
    INSERT INTO public.driver_profiles (user_id, full_name, first_name, last_name, phone, address, profile_picture_url, avatar_url, date_of_birth, city, province, country, postal_code,
      vehicle_category, vehicle_year, vehicle_size, license_plate, license_number, license_issued_on, license_expires_on, license_country)
    VALUES (NEW.id, m->>'full_name', m->>'first_name', m->>'last_name', m->>'phone', m->>'address', m->>'profile_picture_url', m->>'profile_picture_url',
      NULLIF(m->>'date_of_birth','')::date, m->>'city', m->>'province', m->>'country', m->>'postal_code',
      _cat, NULLIF(m->>'vehicle_year','')::integer, m->>'vehicle_size', NULLIF(m->>'license_plate',''), m->>'license_number',
      NULLIF(m->>'license_issued_on','')::date, NULLIF(m->>'license_expires_on','')::date, m->>'license_country');
  END IF;
  RETURN NEW;
END;
$$;