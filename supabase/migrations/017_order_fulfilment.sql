-- Structured fulfilment details for dispatch and delivery operations.
-- Existing orders remain valid; the legacy delivery note is retained.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS fulfillment_type TEXT NOT NULL DEFAULT 'delivery'
    CHECK (fulfillment_type IN ('pickup', 'delivery')),
  ADD COLUMN IF NOT EXISTS pickup_location_id BIGINT REFERENCES public.business_locations(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS pickup_location_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS pickup_location_address TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS delivery_phone TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS delivery_town TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS delivery_address TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS delivery_instructions TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS orders_fulfillment_type_idx ON public.orders(fulfillment_type);
CREATE INDEX IF NOT EXISTS orders_pickup_location_idx ON public.orders(pickup_location_id);

-- Keep the existing atomic checkout RPC intact while allowing pickup orders to
-- skip the configured delivery fee. The nine-argument overload is selected by
-- the current server; the original eight-argument function remains compatible
-- with older clients.
CREATE OR REPLACE FUNCTION public.place_order_with_voucher(
  p_user_id BIGINT,
  p_lines JSONB,
  p_delivery TEXT,
  p_request_key TEXT,
  p_fulfillment_type TEXT,
  p_ref TEXT DEFAULT NULL,
  p_payment_ref TEXT DEFAULT NULL,
  p_demo BOOLEAN DEFAULT FALSE,
  p_voucher_id BIGINT DEFAULT NULL
) RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  created_order_id BIGINT;
  order_row public.orders%ROWTYPE;
  voucher_type TEXT;
  voucher_value INTEGER := 0;
  subtotal INTEGER := 0;
  discount INTEGER := 0;
  total_value INTEGER := 0;
BEGIN
  IF p_fulfillment_type NOT IN ('pickup', 'delivery') THEN RAISE EXCEPTION 'invalid_input'; END IF;
  SELECT id INTO created_order_id FROM public.orders WHERE user_id = p_user_id AND request_key = p_request_key;
  IF FOUND THEN RETURN created_order_id; END IF;
  IF p_voucher_id IS NOT NULL THEN
    SELECT reward_type, discount_value INTO voucher_type, voucher_value
    FROM public.loyalty_vouchers WHERE id = p_voucher_id AND user_id = p_user_id AND status = 'issued';
  END IF;
  created_order_id := public.place_order_with_voucher(p_user_id, p_lines, p_delivery, p_request_key,
    p_ref, p_payment_ref, p_demo, p_voucher_id);
  IF p_fulfillment_type <> 'pickup' THEN RETURN created_order_id; END IF;
  SELECT * INTO order_row FROM public.orders WHERE id = created_order_id FOR UPDATE;
  SELECT COALESCE(SUM(unit_price_kes * qty) FILTER (WHERE is_free = 0), 0)::INTEGER
    INTO subtotal FROM public.order_items AS oi WHERE oi.order_id = created_order_id;
  IF voucher_type = 'fixed_discount' THEN discount := LEAST(subtotal, voucher_value);
  ELSIF voucher_type = 'percentage_discount' THEN discount := LEAST(subtotal, ROUND(subtotal * voucher_value / 100.0)::INTEGER);
  ELSE discount := 0;
  END IF;
  total_value := GREATEST(0, subtotal - discount);
  UPDATE public.orders SET total_kes = total_value, delivery_kes = 0, discount_kes = discount,
    fulfillment_type = 'pickup',
    payment_status = CASE WHEN total_value = 0 THEN 'free' ELSE payment_status END,
    status = CASE WHEN total_value = 0 THEN 'confirmed' ELSE status END
  WHERE id = order_row.id;
  RETURN created_order_id;
END;
$$;

REVOKE ALL ON FUNCTION public.place_order_with_voucher(BIGINT,JSONB,TEXT,TEXT,TEXT,TEXT,TEXT,BOOLEAN,BIGINT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.place_order_with_voucher(BIGINT,JSONB,TEXT,TEXT,TEXT,TEXT,TEXT,BOOLEAN,BIGINT) TO service_role;
