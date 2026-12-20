-- Promote approved pickup-point applicants to their dedicated operator role.
-- The role is intentionally separate from customer so the storefront can
-- provide the correct operational dashboard after sign-in.

UPDATE public.users AS u
SET role = 'pickup_point'
FROM public.pickup_point_operators AS o
JOIN public.pickup_points AS p ON p.id = o.pickup_point_id
WHERE o.user_id = u.id
  AND o.active = true
  AND p.status <> 'inactive'
  AND u.role = 'customer';

CREATE OR REPLACE FUNCTION public.admin_approve_pickup_point_application(p_admin_id BIGINT, p_application_id BIGINT)
RETURNS BIGINT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  a public.pickup_point_applications%ROWTYPE;
  station_id BIGINT;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = p_admin_id AND role = 'admin') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  SELECT * INTO a
  FROM public.pickup_point_applications
  WHERE id = p_application_id
  FOR UPDATE;

  IF NOT FOUND OR a.status NOT IN ('submitted','under_review','information_required') THEN
    RAISE EXCEPTION 'invalid_transition';
  END IF;

  INSERT INTO public.pickup_points(
    application_id, station_name, station_description, contact_phone,
    alternative_phone, contact_email, physical_address, county, town,
    neighbourhood, building_unit, latitude, longitude, location_accuracy,
    operating_days, opening_time, closing_time
  ) VALUES (
    a.id, a.proposed_station_name, a.station_description, a.station_phone,
    a.alternative_contact, a.station_email, a.physical_address, a.county,
    a.town, a.neighbourhood, a.building_unit, a.latitude, a.longitude,
    a.location_accuracy, a.operating_days, a.opening_time, a.closing_time
  )
  ON CONFLICT(application_id) DO UPDATE SET
    status = 'active', accepting_orders = true, updated_at = now()
  RETURNING id INTO station_id;

  INSERT INTO public.pickup_point_operators(pickup_point_id, user_id, is_primary, assigned_by)
  VALUES (station_id, a.applicant_user_id, true, p_admin_id)
  ON CONFLICT(pickup_point_id, user_id) DO UPDATE SET
    active = true, is_primary = true, assigned_by = p_admin_id, assigned_at = now();

  UPDATE public.users
  SET role = 'pickup_point'
  WHERE id = a.applicant_user_id AND role = 'customer';

  UPDATE public.pickup_point_applications
  SET status = 'approved', reviewer_id = p_admin_id, reviewed_at = now(),
      approved_at = now(), updated_at = now()
  WHERE id = a.id;

  RETURN station_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_approve_pickup_point_application(BIGINT,BIGINT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_approve_pickup_point_application(BIGINT,BIGINT) TO service_role;
