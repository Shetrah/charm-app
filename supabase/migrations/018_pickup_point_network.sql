-- Pick-Up Point network foundation.
-- Existing distributor tables are retained for historical compatibility; these
-- tables provide the station, operator, inventory and collection model.

CREATE TABLE IF NOT EXISTS public.pickup_point_applications (
  id BIGSERIAL PRIMARY KEY,
  application_reference TEXT NOT NULL UNIQUE DEFAULT ('PPP-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 10))),
  applicant_user_id BIGINT NOT NULL REFERENCES public.users(id),
  applicant_type TEXT NOT NULL DEFAULT 'individual' CHECK (applicant_type IN ('individual','business')),
  applicant_name TEXT NOT NULL DEFAULT '', applicant_phone TEXT NOT NULL DEFAULT '', applicant_alt_phone TEXT NOT NULL DEFAULT '',
  applicant_identifier TEXT NOT NULL DEFAULT '', applicant_email TEXT NOT NULL DEFAULT '',
  business_name TEXT NOT NULL DEFAULT '', business_registration_number TEXT NOT NULL DEFAULT '', business_contact_name TEXT NOT NULL DEFAULT '', business_phone TEXT NOT NULL DEFAULT '',
  proposed_station_name TEXT NOT NULL DEFAULT '', station_description TEXT NOT NULL DEFAULT '', physical_address TEXT NOT NULL DEFAULT '',
  county TEXT NOT NULL DEFAULT '', town TEXT NOT NULL DEFAULT '', neighbourhood TEXT NOT NULL DEFAULT '', building_unit TEXT NOT NULL DEFAULT '',
  operating_days TEXT NOT NULL DEFAULT '', opening_time TEXT NOT NULL DEFAULT '', closing_time TEXT NOT NULL DEFAULT '', alternative_contact TEXT NOT NULL DEFAULT '', station_phone TEXT NOT NULL DEFAULT '', station_email TEXT NOT NULL DEFAULT '',
  latitude NUMERIC(10,7), longitude NUMERIC(10,7), location_accuracy NUMERIC(10,2), gps_captured_at TIMESTAMPTZ,
  operational_information JSONB NOT NULL DEFAULT '{}', supporting_documents JSONB NOT NULL DEFAULT '[]', station_photos JSONB NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','submitted','under_review','information_required','approved','rejected','withdrawn')),
  reviewer_id BIGINT REFERENCES public.users(id), reviewer_notes TEXT NOT NULL DEFAULT '', rejection_reason TEXT NOT NULL DEFAULT '', applicant_message TEXT NOT NULL DEFAULT '',
  submitted_at TIMESTAMPTZ, reviewed_at TIMESTAMPTZ, approved_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((latitude IS NULL AND longitude IS NULL) OR (latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)),
  CHECK (location_accuracy IS NULL OR location_accuracy >= 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS pickup_point_active_application_idx ON public.pickup_point_applications(applicant_user_id) WHERE status IN ('submitted','under_review','information_required','approved');

CREATE TABLE IF NOT EXISTS public.pickup_points (
  id BIGSERIAL PRIMARY KEY, station_reference TEXT NOT NULL UNIQUE DEFAULT ('PPS-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 10))),
  application_id BIGINT UNIQUE REFERENCES public.pickup_point_applications(id), station_name TEXT NOT NULL, station_description TEXT NOT NULL DEFAULT '',
  contact_phone TEXT NOT NULL DEFAULT '', alternative_phone TEXT NOT NULL DEFAULT '', contact_email TEXT NOT NULL DEFAULT '', physical_address TEXT NOT NULL DEFAULT '', county TEXT NOT NULL DEFAULT '', town TEXT NOT NULL DEFAULT '', neighbourhood TEXT NOT NULL DEFAULT '', building_unit TEXT NOT NULL DEFAULT '',
  latitude NUMERIC(10,7), longitude NUMERIC(10,7), location_accuracy NUMERIC(10,2), operating_days TEXT NOT NULL DEFAULT '', opening_time TEXT NOT NULL DEFAULT '', closing_time TEXT NOT NULL DEFAULT '', accepting_orders BOOLEAN NOT NULL DEFAULT true,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','temporarily_unavailable','at_capacity','suspended','inactive')), capacity_per_day INTEGER NOT NULL DEFAULT 0 CHECK (capacity_per_day >= 0), created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.pickup_point_operators (
  pickup_point_id BIGINT NOT NULL REFERENCES public.pickup_points(id) ON DELETE CASCADE, user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  is_primary BOOLEAN NOT NULL DEFAULT false, active BOOLEAN NOT NULL DEFAULT true, assigned_by BIGINT REFERENCES public.users(id), assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (pickup_point_id,user_id)
);
CREATE INDEX IF NOT EXISTS pickup_point_operator_user_idx ON public.pickup_point_operators(user_id) WHERE active;

CREATE TABLE IF NOT EXISTS public.pickup_point_agreements (
  id BIGSERIAL PRIMARY KEY, title TEXT NOT NULL, version TEXT NOT NULL, content TEXT NOT NULL, effective_date DATE NOT NULL, status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')), created_by BIGINT REFERENCES public.users(id), published_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE(title,version)
);
CREATE TABLE IF NOT EXISTS public.pickup_point_agreement_acceptances (
  id BIGSERIAL PRIMARY KEY, application_id BIGINT NOT NULL REFERENCES public.pickup_point_applications(id) ON DELETE CASCADE, agreement_id BIGINT NOT NULL REFERENCES public.pickup_point_agreements(id), applicant_user_id BIGINT NOT NULL REFERENCES public.users(id), accepted BOOLEAN NOT NULL DEFAULT false, accepted_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE(application_id,agreement_id)
);

CREATE TABLE IF NOT EXISTS public.inventory_movements (
  id BIGSERIAL PRIMARY KEY, product_id BIGINT NOT NULL REFERENCES public.products(id), variant_id BIGINT REFERENCES public.variants(id), quantity INTEGER NOT NULL CHECK (quantity <> 0), movement_type TEXT NOT NULL CHECK (movement_type IN ('warehouse_receipt','station_dispatch','station_receipt','customer_collection','station_transfer','return_to_warehouse','damaged_stock','approved_adjustment','discrepancy_correction')),
  source_location_type TEXT NOT NULL CHECK (source_location_type IN ('warehouse','in_transit','pickup_point','customer','external')), source_location_id BIGINT, destination_location_type TEXT NOT NULL CHECK (destination_location_type IN ('warehouse','in_transit','pickup_point','customer','external')), destination_location_id BIGINT,
  related_reference TEXT, order_id BIGINT REFERENCES public.orders(id), dispatch_id BIGINT, initiated_by BIGINT REFERENCES public.users(id), approved_by BIGINT REFERENCES public.users(id), status TEXT NOT NULL DEFAULT 'finalised' CHECK (status IN ('pending','finalised','voided')), notes TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now(), finalised_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS inventory_movements_variant_idx ON public.inventory_movements(variant_id,created_at DESC);
CREATE TABLE IF NOT EXISTS public.pickup_point_inventory (
  pickup_point_id BIGINT NOT NULL REFERENCES public.pickup_points(id) ON DELETE CASCADE, product_id BIGINT NOT NULL REFERENCES public.products(id), variant_id BIGINT NOT NULL REFERENCES public.variants(id), reserved_quantity INTEGER NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0), reorder_threshold INTEGER NOT NULL DEFAULT 0 CHECK (reorder_threshold >= 0), suggested_reorder_quantity INTEGER NOT NULL DEFAULT 0 CHECK (suggested_reorder_quantity >= 0), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY(pickup_point_id,variant_id)
);
CREATE VIEW public.pickup_point_inventory_balances AS
SELECT i.pickup_point_id,i.product_id,i.variant_id,i.reserved_quantity,i.reorder_threshold,i.suggested_reorder_quantity,
  COALESCE(SUM(CASE WHEN m.destination_location_type='pickup_point' AND m.destination_location_id=i.pickup_point_id THEN m.quantity ELSE 0 END),0)
  - COALESCE(SUM(CASE WHEN m.source_location_type='pickup_point' AND m.source_location_id=i.pickup_point_id THEN ABS(m.quantity) ELSE 0 END),0) AS received_balance,
  COALESCE(SUM(CASE WHEN m.destination_location_type='pickup_point' AND m.destination_location_id=i.pickup_point_id THEN m.quantity ELSE 0 END),0)
  - COALESCE(SUM(CASE WHEN m.source_location_type='pickup_point' AND m.source_location_id=i.pickup_point_id THEN ABS(m.quantity) ELSE 0 END),0) - i.reserved_quantity AS available_quantity
FROM public.pickup_point_inventory i LEFT JOIN public.inventory_movements m ON m.variant_id=i.variant_id AND m.status='finalised'
GROUP BY i.pickup_point_id,i.product_id,i.variant_id,i.reserved_quantity,i.reorder_threshold,i.suggested_reorder_quantity;

CREATE TABLE IF NOT EXISTS public.pickup_point_stock_requests (
  id BIGSERIAL PRIMARY KEY, station_id BIGINT NOT NULL REFERENCES public.pickup_points(id), requested_by BIGINT NOT NULL REFERENCES public.users(id), product_id BIGINT NOT NULL REFERENCES public.products(id), variant_id BIGINT NOT NULL REFERENCES public.variants(id), requested_quantity INTEGER NOT NULL CHECK (requested_quantity > 0), approved_quantity INTEGER NOT NULL DEFAULT 0 CHECK (approved_quantity >= 0), reason TEXT NOT NULL DEFAULT '', administrator_notes TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','under_review','approved','partially_approved','rejected','dispatched','received','cancelled')), reviewed_by BIGINT REFERENCES public.users(id), reviewed_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.pickup_deliveries (
  id BIGSERIAL PRIMARY KEY, order_id BIGINT REFERENCES public.orders(id), station_id BIGINT NOT NULL REFERENCES public.pickup_points(id), dispatch_reference TEXT NOT NULL UNIQUE, status TEXT NOT NULL DEFAULT 'awaiting_dispatch' CHECK (status IN ('awaiting_dispatch','dispatched','in_transit','received','ready_for_collection','collection_in_progress','collected','collection_exception','cancelled','returned')), expected_quantity INTEGER NOT NULL DEFAULT 0 CHECK (expected_quantity >= 0), received_quantity INTEGER NOT NULL DEFAULT 0 CHECK (received_quantity >= 0), dispatched_at TIMESTAMPTZ, received_at TIMESTAMPTZ, acknowledged_by BIGINT REFERENCES public.users(id), discrepancy_details TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.pickup_delivery_lines (
  delivery_id BIGINT NOT NULL REFERENCES public.pickup_deliveries(id) ON DELETE CASCADE, variant_id BIGINT NOT NULL REFERENCES public.variants(id), expected_quantity INTEGER NOT NULL CHECK (expected_quantity > 0), received_quantity INTEGER NOT NULL DEFAULT 0 CHECK (received_quantity >= 0), PRIMARY KEY(delivery_id,variant_id)
);
CREATE TABLE IF NOT EXISTS public.pickup_confirmations (
  id BIGSERIAL PRIMARY KEY, order_id BIGINT NOT NULL REFERENCES public.orders(id), station_id BIGINT NOT NULL REFERENCES public.pickup_points(id), collection_reference TEXT NOT NULL UNIQUE, receiver_name TEXT NOT NULL, signature_storage_path TEXT NOT NULL DEFAULT '', photograph_storage_path TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('in_progress','confirmed','exception','cancelled')), collected_by_operator BIGINT NOT NULL REFERENCES public.users(id), collection_timestamp TIMESTAMPTZ NOT NULL DEFAULT now(), idempotency_key TEXT NOT NULL UNIQUE, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.pickup_confirmation_lines (
  confirmation_id BIGINT NOT NULL REFERENCES public.pickup_confirmations(id) ON DELETE CASCADE, variant_id BIGINT NOT NULL REFERENCES public.variants(id), expected_quantity INTEGER NOT NULL CHECK (expected_quantity > 0), collected_quantity INTEGER NOT NULL CHECK (collected_quantity >= 0), PRIMARY KEY(confirmation_id,variant_id)
);
CREATE TABLE IF NOT EXISTS public.pickup_point_messages (
  id BIGSERIAL PRIMARY KEY, station_id BIGINT NOT NULL REFERENCES public.pickup_points(id), order_id BIGINT REFERENCES public.orders(id), customer_user_id BIGINT REFERENCES public.users(id), sender_user_id BIGINT NOT NULL REFERENCES public.users(id), message_content TEXT NOT NULL CHECK(length(trim(message_content)) BETWEEN 1 AND 2000), read_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.pickup_point_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pickup_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pickup_point_operators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pickup_point_agreements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pickup_point_agreement_acceptances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pickup_point_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pickup_point_stock_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pickup_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pickup_delivery_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pickup_confirmations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pickup_confirmation_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pickup_point_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pickup_point_applications,public.pickup_points,public.pickup_point_operators,public.pickup_point_agreements,public.pickup_point_agreement_acceptances,public.inventory_movements,public.pickup_point_inventory,public.pickup_point_stock_requests,public.pickup_deliveries,public.pickup_delivery_lines,public.pickup_confirmations,public.pickup_confirmation_lines,public.pickup_point_messages FROM anon,authenticated;
GRANT ALL ON public.pickup_point_applications,public.pickup_points,public.pickup_point_operators,public.pickup_point_agreements,public.pickup_point_agreement_acceptances,public.inventory_movements,public.pickup_point_inventory,public.pickup_point_stock_requests,public.pickup_deliveries,public.pickup_delivery_lines,public.pickup_confirmations,public.pickup_confirmation_lines,public.pickup_point_messages TO service_role;
GRANT SELECT ON public.pickup_point_inventory_balances TO service_role;
GRANT USAGE,SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

CREATE OR REPLACE FUNCTION public.admin_approve_pickup_point_application(p_admin_id BIGINT, p_application_id BIGINT)
RETURNS BIGINT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE a public.pickup_point_applications%ROWTYPE; station_id BIGINT;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE id=p_admin_id AND role='admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  SELECT * INTO a FROM public.pickup_point_applications WHERE id=p_application_id FOR UPDATE;
  IF NOT FOUND OR a.status NOT IN ('submitted','under_review','information_required') THEN RAISE EXCEPTION 'invalid_transition'; END IF;
  INSERT INTO public.pickup_points(application_id,station_name,station_description,contact_phone,alternative_phone,contact_email,physical_address,county,town,neighbourhood,building_unit,latitude,longitude,location_accuracy,operating_days,opening_time,closing_time)
  VALUES(a.id,a.proposed_station_name,a.station_description,a.station_phone,a.alternative_contact,a.station_email,a.physical_address,a.county,a.town,a.neighbourhood,a.building_unit,a.latitude,a.longitude,a.location_accuracy,a.operating_days,a.opening_time,a.closing_time)
  ON CONFLICT(application_id) DO UPDATE SET status='active',accepting_orders=true,updated_at=now()
  RETURNING id INTO station_id;
  INSERT INTO public.pickup_point_operators(pickup_point_id,user_id,is_primary,assigned_by) VALUES(station_id,a.applicant_user_id,true,p_admin_id) ON CONFLICT(pickup_point_id,user_id) DO UPDATE SET active=true,assigned_by=p_admin_id;
  UPDATE public.pickup_point_applications SET status='approved',reviewer_id=p_admin_id,reviewed_at=now(),approved_at=now(),updated_at=now() WHERE id=a.id;
  RETURN station_id;
END $$;
REVOKE ALL ON FUNCTION public.admin_approve_pickup_point_application(BIGINT,BIGINT) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_approve_pickup_point_application(BIGINT,BIGINT) TO service_role;
