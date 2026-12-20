-- Preserve dispatch identity even when catalogue entries change or are removed.
ALTER TABLE public.order_items
 ADD COLUMN IF NOT EXISTS variant_reference BIGINT,
 ADD COLUMN IF NOT EXISTS fragrance_snapshot TEXT NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS image_snapshot TEXT NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS product_name_en TEXT NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS product_name_sw TEXT NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS product_name_zh TEXT NOT NULL DEFAULT '';
CREATE OR REPLACE FUNCTION public.snapshot_order_item_variant_label()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
BEGIN
 NEW.variant_reference := NEW.variant_id;
 SELECT name_en,name_sw,name_zh INTO NEW.product_name_en,NEW.product_name_sw,NEW.product_name_zh FROM public.products WHERE id=NEW.product_id;
 IF NEW.variant_id IS NOT NULL THEN
 SELECT label_en,label_sw,label_zh,group_name,image_url
 INTO NEW.variant_label_en,NEW.variant_label_sw,NEW.variant_label_zh,NEW.fragrance_snapshot,NEW.image_snapshot
 FROM public.variants WHERE id=NEW.variant_id AND product_id=NEW.product_id;
 END IF;
 RETURN NEW;
END $$;
