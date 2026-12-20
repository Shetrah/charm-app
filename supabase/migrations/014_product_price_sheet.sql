-- Canonical hierarchy is managed with prices and inventory, not showroom copy.
ALTER TABLE public.variants ADD COLUMN IF NOT EXISTS group_name TEXT NOT NULL DEFAULT '';
UPDATE public.variants v SET group_name=COALESCE(s.content->'variantDetails'->v.id::TEXT->>'groupName','') FROM public.product_showrooms s WHERE s.product_id=v.product_id AND v.group_name='';
CREATE OR REPLACE FUNCTION public.save_product_price_sheet(p_admin_id BIGINT,p_product_id BIGINT,p_rows JSONB)
RETURNS VOID LANGUAGE plpgsql SET search_path=public AS $$
DECLARE r JSONB; variant_key BIGINT;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM users WHERE id=p_admin_id AND role='admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
 PERFORM id FROM products WHERE id=p_product_id FOR UPDATE;
 IF NOT FOUND OR jsonb_typeof(p_rows)<>'array' OR jsonb_array_length(p_rows)<1 OR jsonb_array_length(p_rows)>100 THEN RAISE EXCEPTION 'invalid_input'; END IF;
 FOR r IN SELECT value FROM jsonb_array_elements(p_rows) LOOP
 IF length(trim(r->>'groupName'))>200 OR NULLIF(trim(r->>'label'),'') IS NULL OR length(r->>'label')>100 OR (r->>'priceKes')::INTEGER<1 OR (r->>'stock')::INTEGER<0 OR (COALESCE(r->>'imageUrl','')<>'' AND r->>'imageUrl' !~ '^https://') THEN RAISE EXCEPTION 'invalid_input'; END IF;
 IF r->>'id' IS NULL THEN
 INSERT INTO variants(product_id,group_name,label_en,label_sw,label_zh,price_kes,stock,image_url)
 VALUES(p_product_id,trim(r->>'groupName'),r->>'label',r->>'label',r->>'label',(r->>'priceKes')::INTEGER,(r->>'stock')::INTEGER,COALESCE(r->>'imageUrl',''));
 ELSE
 UPDATE variants SET group_name=trim(r->>'groupName'), label_en=r->>'label',price_kes=(r->>'priceKes')::INTEGER,stock=(r->>'stock')::INTEGER,image_url=COALESCE(r->>'imageUrl','') WHERE id=(r->>'id')::BIGINT AND product_id=p_product_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'invalid_input'; END IF;
 END IF;
 END LOOP;
 INSERT INTO admin_audit(admin_id,action,details) VALUES(p_admin_id,'product_price_sheet',jsonb_build_object('productId',p_product_id,'rows',p_rows)::TEXT);
END $$;
REVOKE ALL ON FUNCTION public.save_product_price_sheet(BIGINT,BIGINT,JSONB) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_product_price_sheet(BIGINT,BIGINT,JSONB) TO service_role;
