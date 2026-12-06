ALTER TABLE public.customer_profiles ADD COLUMN IF NOT EXISTS city text, ADD COLUMN IF NOT EXISTS province text, ADD COLUMN IF NOT EXISTS country text, ADD COLUMN IF NOT EXISTS postal_code text;
ALTER TABLE public.driver_profiles ADD COLUMN IF NOT EXISTS city text, ADD COLUMN IF NOT EXISTS province text, ADD COLUMN IF NOT EXISTS country text, ADD COLUMN IF NOT EXISTS postal_code text;
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _role app_role;
  _requested text;
  m jsonb := NEW.raw_user_meta_data;
BEGIN
  _requested := m->>'role';
  _role := CASE WHEN _requested = 'driver' THEN 'driver'::app_role ELSE 'customer'::app_role END;
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, _role);
  IF _role = 'customer' THEN
    INSERT INTO public.customer_profiles (user_id, full_name, phone, address, city, province, country, postal_code)
    VALUES (NEW.id, m->>'full_name', m->>'phone', m->>'address', m->>'city', m->>'province', m->>'country', m->>'postal_code');
  ELSIF _role = 'driver' THEN
    INSERT INTO public.driver_profiles (user_id, full_name, phone, address, profile_picture_url, avatar_url, date_of_birth, city, province, country, postal_code)
    VALUES (NEW.id, m->>'full_name', m->>'phone', m->>'address', m->>'profile_picture_url', m->>'profile_picture_url',
      NULLIF(m->>'date_of_birth','')::date, m->>'city', m->>'province', m->>'country', m->>'postal_code');
  END IF;
  RETURN NEW;
END;
$$;