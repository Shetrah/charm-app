-- Rename customer-facing marketplace defaults without changing order, account,
-- inventory, rewards, pickup-point, or commission history.
UPDATE public.pickup_point_agreements
SET title = replace(title, 'Charm', 'Sokogo'),
    content = replace(content, 'Charm', 'Sokogo')
WHERE title ILIKE '%Charm%' OR content ILIKE '%Charm%';

UPDATE public.distributor_recruitment
SET title = replace(title, 'Charm', 'Sokogo'),
    content = replace(content, 'Charm', 'Sokogo'),
    terms = replace(terms, 'Charm', 'Sokogo')
WHERE title ILIKE '%Charm%' OR content ILIKE '%Charm%' OR terms ILIKE '%Charm%';

-- Product categories are marketplace data, not a fixed cleaning-care enum.
-- Existing category values remain valid and new categories can be added freely.
CREATE OR REPLACE FUNCTION public.create_product(
  p_admin_id BIGINT,
  p_product JSONB
) RETURNS BIGINT
LANGUAGE plpgsql
AS $$
DECLARE
  product_id BIGINT;
  product_name TEXT := trim(p_product->>'name');
  slug_base TEXT;
  variant_label TEXT := trim(p_product->>'label');
BEGIN
  IF product_name IS NULL OR product_name='' OR length(product_name)>100 OR
     length(COALESCE(p_product->>'description',''))>2000 OR
     trim(COALESCE(p_product->>'category','')) = '' OR length(trim(p_product->>'category')) > 100 OR
     variant_label IS NULL OR variant_label='' OR length(variant_label)>100 OR
     (p_product->>'priceKes')::INTEGER<1 OR (p_product->>'stock')::INTEGER<0 THEN
    RAISE EXCEPTION 'invalid_input';
  END IF;
  slug_base:=trim(both '-' from regexp_replace(lower(product_name),'[^a-z0-9]+','-','g'));
  INSERT INTO public.products(slug,category,name_en,name_sw,name_zh,desc_en,desc_sw,desc_zh,image_url)
  VALUES(slug_base||'-'||substr(md5(random()::TEXT),1,6),p_product->>'category',product_name,
    COALESCE(NULLIF(p_product->>'nameSw',''),product_name),
    COALESCE(NULLIF(p_product->>'nameZh',''),product_name),
    COALESCE(p_product->>'description',''),COALESCE(p_product->>'description',''),
    COALESCE(p_product->>'description',''),COALESCE(p_product->>'imageUrl',''))
  RETURNING id INTO product_id;
  INSERT INTO public.variants(product_id,label_en,label_sw,label_zh,price_kes,stock)
  VALUES(product_id,variant_label,COALESCE(NULLIF(p_product->>'labelSw',''),variant_label),
    COALESCE(NULLIF(p_product->>'labelZh',''),variant_label),
    (p_product->>'priceKes')::INTEGER,(p_product->>'stock')::INTEGER);
  INSERT INTO public.admin_audit(admin_id,action,details)
  VALUES(p_admin_id,'product_create',jsonb_build_object('id',product_id)::TEXT);
  RETURN product_id;
END;
$$;
