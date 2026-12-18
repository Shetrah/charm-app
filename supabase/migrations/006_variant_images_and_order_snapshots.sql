ALTER TABLE public.variants
  ADD COLUMN IF NOT EXISTS image_url TEXT NOT NULL DEFAULT '';

ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS variant_label_en TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS variant_label_sw TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS variant_label_zh TEXT NOT NULL DEFAULT '';

UPDATE public.order_items AS item
SET variant_label_en = variant.label_en,
    variant_label_sw = variant.label_sw,
    variant_label_zh = variant.label_zh
FROM public.variants AS variant
WHERE item.variant_id = variant.id
  AND (item.variant_label_en = '' OR item.variant_label_sw = '' OR item.variant_label_zh = '');

DO $$
DECLARE
  constraint_row RECORD;
BEGIN
  FOR constraint_row IN
    SELECT constraint_info.conname
    FROM pg_constraint AS constraint_info
    JOIN pg_attribute AS column_info
      ON column_info.attrelid = constraint_info.conrelid
     AND column_info.attnum = ANY(constraint_info.conkey)
    WHERE constraint_info.conrelid = 'public.order_items'::regclass
      AND constraint_info.contype = 'f'
      AND column_info.attname = 'variant_id'
  LOOP
    EXECUTE format('ALTER TABLE public.order_items DROP CONSTRAINT %I', constraint_row.conname);
  END LOOP;
END;
$$;

ALTER TABLE public.order_items
  ADD CONSTRAINT order_items_variant_id_fkey
  FOREIGN KEY (variant_id) REFERENCES public.variants(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.snapshot_order_item_variant_label()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.variant_id IS NOT NULL THEN
    SELECT variant.label_en, variant.label_sw, variant.label_zh
    INTO NEW.variant_label_en, NEW.variant_label_sw, NEW.variant_label_zh
    FROM public.variants AS variant
    WHERE variant.id = NEW.variant_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS order_item_variant_label_snapshot ON public.order_items;
CREATE TRIGGER order_item_variant_label_snapshot
BEFORE INSERT ON public.order_items
FOR EACH ROW
EXECUTE FUNCTION public.snapshot_order_item_variant_label();

CREATE OR REPLACE FUNCTION public.admin_delete_variant(
  p_admin_id BIGINT,
  p_product_id BIGINT,
  p_variant_id BIGINT
) RETURNS TEXT
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  variant_row public.variants%ROWTYPE;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = p_admin_id AND role = 'admin') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  PERFORM 1 FROM public.products WHERE id = p_product_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;

  SELECT * INTO variant_row
  FROM public.variants
  WHERE id = p_variant_id AND product_id = p_product_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;

  IF (SELECT count(*) FROM public.variants WHERE product_id = p_product_id) <= 1 THEN
    RAISE EXCEPTION 'variant_last';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.order_items AS item
    JOIN public.orders AS order_row ON order_row.id = item.order_id
    WHERE item.variant_id = p_variant_id
      AND order_row.payment_status = 'pending'
      AND order_row.status = 'awaiting_payment'
  ) THEN
    RAISE EXCEPTION 'variant_pending_order';
  END IF;

  DELETE FROM public.variants WHERE id = p_variant_id;
  INSERT INTO public.admin_audit(admin_id, action, details)
  VALUES (p_admin_id, 'variant_delete', jsonb_build_object(
    'productId', p_product_id,
    'variantId', p_variant_id
  )::TEXT);
  RETURN variant_row.image_url;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_variant_image(
  p_admin_id BIGINT,
  p_product_id BIGINT,
  p_variant_id BIGINT,
  p_image_url TEXT
) RETURNS VOID
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = p_admin_id AND role = 'admin') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  IF p_image_url IS NULL OR length(p_image_url) > 1000 OR p_image_url !~ '^https://' THEN
    RAISE EXCEPTION 'invalid_input';
  END IF;
  UPDATE public.variants SET image_url = p_image_url
  WHERE id = p_variant_id AND product_id = p_product_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  INSERT INTO public.admin_audit(admin_id, action, details)
  VALUES (p_admin_id, 'variant_image_update', jsonb_build_object(
    'productId', p_product_id,
    'variantId', p_variant_id
  )::TEXT);
END;
$$;

REVOKE ALL ON FUNCTION public.snapshot_order_item_variant_label() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_delete_variant(BIGINT, BIGINT, BIGINT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_update_variant_image(BIGINT, BIGINT, BIGINT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.snapshot_order_item_variant_label() TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_delete_variant(BIGINT, BIGINT, BIGINT) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_update_variant_image(BIGINT, BIGINT, BIGINT, TEXT) TO service_role;
