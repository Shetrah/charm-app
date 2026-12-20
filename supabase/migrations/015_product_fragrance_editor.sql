-- Extend the existing atomic product editor to persist fragrance and size labels.
CREATE OR REPLACE FUNCTION public.admin_update_product(
  p_admin_id BIGINT,
  p_product_id BIGINT,
  p_update JSONB
) RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
  variant_row JSONB;
BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.products WHERE id=p_product_id) THEN RAISE EXCEPTION 'invalid_input'; END IF;

  IF p_update ? 'active' THEN
    UPDATE public.products SET active=CASE WHEN (p_update->>'active')::BOOLEAN THEN 1 ELSE 0 END
    WHERE id=p_product_id;
  END IF;
  IF p_update ? 'imageUrl' THEN
    UPDATE public.products SET image_url=p_update->>'imageUrl' WHERE id=p_product_id;
  END IF;
  IF p_update ? 'category' THEN
    UPDATE public.products SET category=p_update->>'category' WHERE id=p_product_id;
  END IF;
  IF p_update ? 'name' THEN
    UPDATE public.products SET name_en=p_update->>'name' WHERE id=p_product_id;
  END IF;
  IF p_update ? 'description' THEN
    UPDATE public.products SET desc_en=p_update->>'description' WHERE id=p_product_id;
  END IF;
  IF p_update ? 'names' THEN
    IF jsonb_typeof(p_update->'names')<>'object' OR
       NULLIF(trim(p_update->'names'->>'en'),'') IS NULL OR
       NULLIF(trim(p_update->'names'->>'sw'),'') IS NULL OR
       NULLIF(trim(p_update->'names'->>'zh'),'') IS NULL OR
       length(p_update->'names'->>'en')>100 OR
       length(p_update->'names'->>'sw')>100 OR
       length(p_update->'names'->>'zh')>100 THEN
      RAISE EXCEPTION 'invalid_input';
    END IF;
    UPDATE public.products SET
      name_en=p_update->'names'->>'en',
      name_sw=p_update->'names'->>'sw',
      name_zh=p_update->'names'->>'zh'
    WHERE id=p_product_id;
  END IF;
  IF p_update ? 'descriptions' THEN
    IF jsonb_typeof(p_update->'descriptions')<>'object' OR
       p_update->'descriptions'->>'en' IS NULL OR
       p_update->'descriptions'->>'sw' IS NULL OR
       p_update->'descriptions'->>'zh' IS NULL OR
       length(p_update->'descriptions'->>'en')>2000 OR
       length(p_update->'descriptions'->>'sw')>2000 OR
       length(p_update->'descriptions'->>'zh')>2000 THEN
      RAISE EXCEPTION 'invalid_input';
    END IF;
    UPDATE public.products SET
      desc_en=p_update->'descriptions'->>'en',
      desc_sw=p_update->'descriptions'->>'sw',
      desc_zh=p_update->'descriptions'->>'zh'
    WHERE id=p_product_id;
  END IF;
  IF p_update ? 'variants' THEN
    IF jsonb_typeof(p_update->'variants')<>'array' THEN RAISE EXCEPTION 'invalid_input'; END IF;
    FOR variant_row IN SELECT value FROM jsonb_array_elements(p_update->'variants') LOOP
      IF (variant_row ? 'groupName' AND (jsonb_typeof(variant_row->'groupName')<>'string' OR length(variant_row->>'groupName')>200)) OR (variant_row ? 'label' AND (NULLIF(trim(variant_row->>'label'),'') IS NULL OR length(variant_row->>'label')>100)) THEN RAISE EXCEPTION 'invalid_input'; END IF;
      UPDATE public.variants SET
        group_name=CASE WHEN variant_row ? 'groupName' THEN trim(variant_row->>'groupName') ELSE group_name END,
        label_en=CASE WHEN variant_row ? 'label' THEN variant_row->>'label' ELSE label_en END,
        price_kes=(variant_row->>'priceKes')::INTEGER,
        stock=(variant_row->>'stock')::INTEGER
      WHERE id=(variant_row->>'id')::BIGINT AND product_id=p_product_id;
      IF NOT FOUND THEN RAISE EXCEPTION 'invalid_input'; END IF;
    END LOOP;
  END IF;
  INSERT INTO public.admin_audit(admin_id,action,details)
  VALUES(p_admin_id,'product_update',jsonb_build_object('id',p_product_id,'changes',p_update)::TEXT);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_product(BIGINT,BIGINT,JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_product(BIGINT,BIGINT,JSONB) TO service_role;
