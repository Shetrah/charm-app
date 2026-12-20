-- Classification describes a location; it does not grant operational permissions.
CREATE TABLE public.location_classifications (
 id BIGSERIAL PRIMARY KEY,
 name TEXT NOT NULL UNIQUE CHECK(length(trim(name)) BETWEEN 1 AND 100),
 description TEXT NOT NULL DEFAULT '' CHECK(length(description) <= 1000)
);
CREATE TABLE public.business_locations (
 id BIGSERIAL PRIMARY KEY,
 name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 150),
 address TEXT NOT NULL DEFAULT '' CHECK(length(address) <= 1000),
 active BOOLEAN NOT NULL DEFAULT false,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE public.business_location_classifications (
 location_id BIGINT NOT NULL REFERENCES public.business_locations(id) ON DELETE CASCADE,
 classification_id BIGINT NOT NULL REFERENCES public.location_classifications(id),
 PRIMARY KEY(location_id, classification_id)
);
INSERT INTO public.location_classifications(name, description) VALUES
 ('Pickup station','Receives customer orders for collection; does not require wholesale stock investment.'),
 ('Distributor','Distribution business; commercial terms and stock commitments require separate agreement.'),
 ('Company outlet','Charm operated business location.'),
 ('Warehouse','Stock storage location; inventory responsibilities configured separately.');
ALTER TABLE public.location_classifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_location_classifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.location_classifications, public.business_locations, public.business_location_classifications FROM anon, authenticated;
GRANT ALL ON public.location_classifications, public.business_locations, public.business_location_classifications TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.location_classifications_id_seq, public.business_locations_id_seq TO service_role;
CREATE FUNCTION public.save_business_location(p_id BIGINT, p_name TEXT, p_address TEXT, p_active BOOLEAN, p_classes BIGINT[])
RETURNS BIGINT LANGUAGE plpgsql SET search_path = public AS $$
DECLARE location_key BIGINT;
BEGIN
 IF cardinality(p_classes) IS NULL OR cardinality(p_classes) < 1 OR cardinality(p_classes) > 50 THEN RAISE EXCEPTION 'invalid_input'; END IF;
 IF p_id IS NULL THEN
  INSERT INTO business_locations(name,address,active) VALUES(trim(p_name),p_address,p_active) RETURNING id INTO location_key;
 ELSE
  SELECT id INTO location_key FROM business_locations WHERE id=p_id FOR UPDATE;
  IF location_key IS NULL THEN RAISE EXCEPTION 'not_found'; END IF;
  UPDATE business_locations SET name=trim(p_name),address=p_address,active=p_active WHERE id=location_key;
 END IF;
 DELETE FROM business_location_classifications WHERE location_id=location_key;
 INSERT INTO business_location_classifications(location_id,classification_id) SELECT location_key, id FROM unnest(p_classes) AS ids(id) GROUP BY id;
 RETURN location_key;
END $$;
REVOKE ALL ON FUNCTION public.save_business_location(BIGINT,TEXT,TEXT,BOOLEAN,BIGINT[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_business_location(BIGINT,TEXT,TEXT,BOOLEAN,BIGINT[]) TO service_role;
