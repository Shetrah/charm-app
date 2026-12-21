CREATE OR REPLACE FUNCTION public.bootstrap_app(
  p_admin_email TEXT,
  p_password_hash TEXT,
  p_referral_code TEXT
) RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
  product_id BIGINT;
  product_row RECORD;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.products) THEN
    FOR product_row IN
      SELECT * FROM (VALUES
        ('shower-gel','personal','Shower Gel','Gel ya Kuoga','沐浴露','Luxurious, naturally derived shower gel.','Gel ya kuoga ya kifahari, yenye viambato asili.','奢华、天然成分的沐浴露。'),
        ('shampoo','personal','Shampoo','Shampoo','洗发水','Cleanses, strengthens and adds shine.','Husafisha, huimarisha na kuongeza mng''ao.','清洁、强韧并增添光泽。'),
        ('handwash','personal','Handwash','Sabuni ya Mikono','洗手液','Gentle handwash that moisturises.','Sabuni ya mikono laini inayolainisha ngozi.','温和保湿的洗手液。'),
        ('laundry','household','Laundry Detergent','Sabuni ya Kufulia','洗衣液','Removes tough stains, kind to fabrics.','Huondoa madoa magumu, laini kwa nguo.','去除顽固污渍，对织物温和。'),
        ('dishwash','household','Dishwashing Liquid','Sabuni ya Vyombo','洗碗液','Concentrated formula that cuts grease.','Mchanganyiko uliokolezwa unaoondoa mafuta.','浓缩配方，去油力强。'),
        ('interior','automotive','Interior Cleaner','Kisafishaji cha Ndani ya Gari','汽车内饰清洁剂','Safe on leather, fabric and plastic.','Salama kwa ngozi, kitambaa na plastiki.','适用于皮革、织物和塑料。'),
        ('tire-wax','automotive','Tire Wax','Wax ya Matairi','轮胎蜡','Deep shine with UV protection.','Mng''ao wa kina na kinga dhidi ya UV.','深层光泽，防紫外线。'),
        ('windshield','automotive','Windshield Washer Fluid','Kimiminika cha Kioo cha Mbele','挡风玻璃清洗液','Removes bugs, grime and road film.','Huondoa wadudu, uchafu na vumbi la barabarani.','去除虫迹、污垢和路面薄膜。')
      ) AS products(slug,category,name_en,name_sw,name_zh,desc_en,desc_sw,desc_zh)
    LOOP
      INSERT INTO public.products(slug,category,name_en,name_sw,name_zh,desc_en,desc_sw,desc_zh)
      VALUES(product_row.slug,product_row.category,product_row.name_en,product_row.name_sw,product_row.name_zh,
             product_row.desc_en,product_row.desc_sw,product_row.desc_zh)
      RETURNING id INTO product_id;
      INSERT INTO public.variants(product_id,label_en,label_sw,label_zh,price_kes,stock)
      VALUES
        (product_id,'Small (500 ml)','Ndogo (500 ml)','小号 (500 ml)',650,50),
        (product_id,'Large (1 L)','Kubwa (1 L)','大号 (1 L)',1100,40);
    END LOOP;

    INSERT INTO public.settings(key,value) VALUES
      ('required','3'),('reward_units','1'),('max_rewards','3'),('own_counts','1'),('enabled','1'),('mixed','0'),('payment_instructions','')
    ON CONFLICT(key) DO NOTHING;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.users WHERE role='admin') THEN
    INSERT INTO public.users(name,email,password_hash,role,referral_code)
    VALUES('Charm Admin',lower(trim(p_admin_email)),p_password_hash,p_referral_code);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.credit_paid_order(p_order_id BIGINT)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
  buyer public.users%ROWTYPE;
  item RECORD;
  program_enabled BOOLEAN;
  own_counts_enabled BOOLEAN;
  inserted_credit BIGINT;
BEGIN
  SELECT u.* INTO buyer FROM public.users u
  JOIN public.orders o ON o.user_id=u.id WHERE o.id=p_order_id;

  FOR item IN
    SELECT product_id,qty,unit_price_kes,is_free FROM public.order_items WHERE order_id=p_order_id
  LOOP
    IF item.is_free=1 OR item.unit_price_kes<=0 THEN CONTINUE; END IF;
    SELECT COALESCE((SELECT value='1' FROM public.settings WHERE key='enabled'),true) INTO program_enabled;
    SELECT COALESCE((SELECT value='1' FROM public.settings WHERE key='own_counts'),true) INTO own_counts_enabled;
    SELECT program_enabled AND COALESCE(pr.enabled,1)<>0,
           own_counts_enabled AND COALESCE(pr.own_counts,1)<>0
    INTO program_enabled,own_counts_enabled
    FROM (SELECT 1) seed LEFT JOIN public.product_rules pr ON pr.product_id=item.product_id;
    IF NOT program_enabled THEN CONTINUE; END IF;

    IF own_counts_enabled THEN
      INSERT INTO public.progress(user_id,product_id,count,own_count,ref_count)
      VALUES(buyer.id,item.product_id,item.qty,item.qty,0)
      ON CONFLICT(user_id,product_id) DO UPDATE SET
        count=public.progress.count+EXCLUDED.count,
        own_count=public.progress.own_count+EXCLUDED.own_count;
      INSERT INTO public.reward_audit(user_id,product_id,order_id,kind,units)
      VALUES(buyer.id,item.product_id,p_order_id,'own',item.qty);
    END IF;

    IF buyer.referred_by IS NOT NULL AND buyer.referred_by<>buyer.id THEN
      INSERT INTO public.referral_credits(referrer_id,referred_id,product_id)
      VALUES(buyer.referred_by,buyer.id,item.product_id)
      ON CONFLICT DO NOTHING RETURNING 1 INTO inserted_credit;
      IF FOUND THEN
        INSERT INTO public.progress(user_id,product_id,count,own_count,ref_count)
        VALUES(buyer.referred_by,item.product_id,1,0,1)
        ON CONFLICT(user_id,product_id) DO UPDATE SET
          count=public.progress.count+1,
          ref_count=public.progress.ref_count+1;
        INSERT INTO public.reward_audit(user_id,product_id,order_id,kind,units)
        VALUES(buyer.referred_by,item.product_id,p_order_id,'referral',1);
      END IF;
      inserted_credit := NULL;
    END IF;
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.place_order(
  p_user_id BIGINT,
  p_lines JSONB,
  p_delivery TEXT,
  p_request_key TEXT,
  p_ref TEXT DEFAULT NULL,
  p_payment_ref TEXT DEFAULT NULL,
  p_demo BOOLEAN DEFAULT FALSE
) RETURNS BIGINT
LANGUAGE plpgsql
AS $$
DECLARE
  existing_id BIGINT;
  referrer_id BIGINT;
  current_parent BIGINT;
  buyer public.users%ROWTYPE;
  line JSONB;
  variant_row RECORD;
  order_id BIGINT;
  line_qty INTEGER;
  promo_pct INTEGER;
  line_price INTEGER;
  order_total INTEGER := 0;
BEGIN
  PERFORM 1 FROM public.users WHERE id=p_user_id AND role='customer' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden'; END IF;
  SELECT id INTO existing_id FROM public.orders WHERE user_id=p_user_id AND request_key=p_request_key;
  IF existing_id IS NOT NULL THEN RETURN existing_id; END IF;
  IF jsonb_typeof(p_lines)<>'array' OR jsonb_array_length(p_lines)=0 OR jsonb_array_length(p_lines)>100 THEN
    RAISE EXCEPTION 'invalid_input';
  END IF;

  IF p_ref IS NOT NULL AND trim(p_ref)<>'' THEN
    SELECT id INTO referrer_id FROM public.users
    WHERE referral_code=upper(trim(p_ref)) AND role='customer';
    IF referrer_id IS NULL OR referrer_id=p_user_id THEN RAISE EXCEPTION 'invalid_referral'; END IF;
    SELECT * INTO buyer FROM public.users WHERE id=p_user_id;
    IF buyer.referred_by=referrer_id THEN
      NULL;
    ELSIF buyer.referred_by IS NOT NULL OR EXISTS(SELECT 1 FROM public.orders WHERE user_id=p_user_id) THEN
      RAISE EXCEPTION 'referral_locked';
    ELSE
      current_parent := referrer_id;
      WHILE current_parent IS NOT NULL LOOP
        IF current_parent=p_user_id THEN RAISE EXCEPTION 'invalid_referral'; END IF;
        SELECT referred_by INTO current_parent FROM public.users WHERE id=current_parent;
      END LOOP;
      UPDATE public.users SET referred_by=referrer_id WHERE id=p_user_id;
    END IF;
  END IF;

  FOR line IN SELECT value FROM jsonb_array_elements(p_lines)
  LOOP
    line_qty := (line->>'qty')::INTEGER;
    IF line_qty<1 OR line_qty>50 THEN RAISE EXCEPTION 'invalid_quantity'; END IF;
    SELECT v.*,p.id AS pid INTO variant_row
    FROM public.variants v JOIN public.products p ON p.id=v.product_id
    WHERE v.id=(line->>'variantId')::BIGINT AND p.active=1 FOR UPDATE OF v;
    IF NOT FOUND THEN RAISE EXCEPTION 'invalid_variant'; END IF;
    UPDATE public.variants SET stock=stock-line_qty
    WHERE id=variant_row.id AND stock>=line_qty;
    IF NOT FOUND THEN RAISE EXCEPTION 'out_of_stock'; END IF;
    SELECT COALESCE(MAX(pct),0) INTO promo_pct FROM public.promotions
    WHERE product_id=variant_row.pid AND active=1
      AND (starts_at IS NULL OR starts_at<=CURRENT_TIMESTAMP)
      AND (ends_at IS NULL OR ends_at>CURRENT_TIMESTAMP);
    line_price := round(variant_row.price_kes*(1-promo_pct/100.0));
    order_total := order_total + line_price*line_qty;
  END LOOP;
  IF order_total<=0 THEN RAISE EXCEPTION 'invalid_input'; END IF;

  INSERT INTO public.orders(user_id,total_kes,payment_status,status,delivery,request_key,payment_ref)
  VALUES(p_user_id,order_total,'pending','awaiting_payment',p_delivery,p_request_key,p_payment_ref)
  RETURNING id INTO order_id;

  FOR line IN SELECT value FROM jsonb_array_elements(p_lines)
  LOOP
    SELECT v.*,p.id AS pid INTO variant_row
    FROM public.variants v JOIN public.products p ON p.id=v.product_id
    WHERE v.id=(line->>'variantId')::BIGINT;
    SELECT COALESCE(MAX(pct),0) INTO promo_pct FROM public.promotions
    WHERE product_id=variant_row.pid AND active=1
      AND (starts_at IS NULL OR starts_at<=CURRENT_TIMESTAMP)
      AND (ends_at IS NULL OR ends_at>CURRENT_TIMESTAMP);
    line_price := round(variant_row.price_kes*(1-promo_pct/100.0));
    INSERT INTO public.order_items(order_id,product_id,variant_id,qty,unit_price_kes,is_free)
    VALUES(order_id,variant_row.pid,variant_row.id,(line->>'qty')::INTEGER,line_price,0);
  END LOOP;

  IF p_demo THEN
    UPDATE public.orders SET payment_status='paid',status='confirmed',payment_ref='DEMO-'||order_id,
      confirmed_at=CURRENT_TIMESTAMP WHERE id=order_id;
    PERFORM public.credit_paid_order(order_id);
  END IF;
  RETURN order_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.claim_reward(
  p_user_id BIGINT,
  p_product_id BIGINT,
  p_variant_id BIGINT,
  p_delivery TEXT,
  p_request_key TEXT,
  p_source TEXT DEFAULT NULL
) RETURNS BIGINT
LANGUAGE plpgsql
AS $$
DECLARE
  existing_id BIGINT;
  user_row public.users%ROWTYPE;
  rule_row public.product_rules%ROWTYPE;
  product_row public.products%ROWTYPE;
  progress_row public.progress%ROWTYPE;
  required_count INTEGER;
  reward_units_count INTEGER;
  max_rewards_count INTEGER;
  own_counts_enabled BOOLEAN;
  enabled_program BOOLEAN;
  mixed_enabled BOOLEAN;
  own_available INTEGER;
  ref_available INTEGER;
  total_available INTEGER;
  own_use INTEGER := 0;
  ref_use INTEGER := 0;
  order_id BIGINT;
BEGIN
  PERFORM 1 FROM public.users WHERE id=p_user_id FOR UPDATE;
  SELECT id INTO existing_id FROM public.orders WHERE user_id=p_user_id AND request_key=p_request_key;
  IF existing_id IS NOT NULL THEN RETURN existing_id; END IF;
  SELECT * INTO user_row FROM public.users WHERE id=p_user_id AND role='customer';
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden'; END IF;
  SELECT * INTO product_row FROM public.products WHERE id=p_product_id AND active=1;
  IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.variants WHERE id=p_variant_id AND product_id=p_product_id) THEN
    RAISE EXCEPTION 'invalid_variant';
  END IF;
  SELECT * INTO rule_row FROM public.product_rules WHERE product_id=p_product_id;
  SELECT COALESCE((SELECT value::INTEGER FROM public.settings WHERE key='required'),3),
         COALESCE((SELECT value::INTEGER FROM public.settings WHERE key='reward_units'),1),
         COALESCE((SELECT value::INTEGER FROM public.settings WHERE key='max_rewards'),3),
         COALESCE((SELECT value='1' FROM public.settings WHERE key='own_counts'),true),
         COALESCE((SELECT value='1' FROM public.settings WHERE key='enabled'),true),
         COALESCE((SELECT value='1' FROM public.settings WHERE key='mixed'),false)
  INTO required_count,reward_units_count,max_rewards_count,own_counts_enabled,enabled_program,mixed_enabled;
  required_count := COALESCE(rule_row.required,required_count);
  reward_units_count := COALESCE(rule_row.reward_units,reward_units_count);
  enabled_program := enabled_program AND COALESCE(rule_row.enabled,1)<>0;
  own_counts_enabled := own_counts_enabled AND COALESCE(rule_row.own_counts,1)<>0;
  SELECT * INTO progress_row FROM public.progress WHERE user_id=p_user_id AND product_id=p_product_id FOR UPDATE;
  own_available := CASE WHEN own_counts_enabled THEN COALESCE(progress_row.own_count,0) ELSE 0 END;
  ref_available := COALESCE(progress_row.ref_count,0);
  total_available := CASE WHEN mixed_enabled
    THEN floor((own_available+ref_available)::NUMERIC/required_count)::INTEGER
    ELSE floor(own_available::NUMERIC/required_count)::INTEGER+floor(ref_available::NUMERIC/required_count)::INTEGER END;
  IF NOT enabled_program THEN RAISE EXCEPTION 'rewards_paused'; END IF;
  IF max_rewards_count>0 AND user_row.rewards_claimed>=max_rewards_count THEN RAISE EXCEPTION 'reward_limit'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.orders o JOIN public.order_items i ON i.order_id=o.id
    WHERE o.user_id=p_user_id AND o.payment_status='paid' AND i.is_free=0 AND i.product_id=p_product_id
  ) THEN RAISE EXCEPTION 'not_enough_purchases'; END IF;
  IF total_available<1 THEN RAISE EXCEPTION 'not_enough_purchases'; END IF;

  IF p_source='own' AND own_available>=required_count THEN own_use:=required_count;
  ELSIF p_source='referral' AND ref_available>=required_count THEN ref_use:=required_count;
  ELSIF p_source IS NULL AND ref_available>=required_count THEN ref_use:=required_count;
  ELSIF p_source IS NULL AND own_available>=required_count THEN own_use:=required_count;
  ELSIF (p_source IS NULL OR p_source='mixed') AND mixed_enabled THEN
    ref_use:=LEAST(ref_available,required_count);
    own_use:=required_count-ref_use;
  ELSE RAISE EXCEPTION 'not_enough_purchases';
  END IF;

  UPDATE public.variants SET stock=stock-reward_units_count
  WHERE id=p_variant_id AND stock>=reward_units_count;
  IF NOT FOUND THEN RAISE EXCEPTION 'out_of_stock'; END IF;
  UPDATE public.progress SET count=count-required_count,own_count=own_count-own_use,ref_count=ref_count-ref_use
  WHERE user_id=p_user_id AND product_id=p_product_id;
  UPDATE public.users SET rewards_claimed=rewards_claimed+1 WHERE id=p_user_id;
  INSERT INTO public.orders(user_id,total_kes,payment_status,status,delivery,request_key)
  VALUES(p_user_id,0,'free','confirmed',p_delivery,p_request_key) RETURNING id INTO order_id;
  INSERT INTO public.order_items(order_id,product_id,variant_id,qty,unit_price_kes,is_free)
  VALUES(order_id,p_product_id,p_variant_id,reward_units_count,0,1);
  IF own_use>0 THEN
    INSERT INTO public.reward_audit(user_id,product_id,order_id,kind,units) VALUES(p_user_id,p_product_id,order_id,'claim_own',-own_use);
  END IF;
  IF ref_use>0 THEN
    INSERT INTO public.reward_audit(user_id,product_id,order_id,kind,units) VALUES(p_user_id,p_product_id,order_id,'claim_referral',-ref_use);
  END IF;
  RETURN order_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.confirm_payment(
  p_order_id BIGINT,
  p_reference TEXT,
  p_admin_id BIGINT
) RETURNS BIGINT
LANGUAGE plpgsql
AS $$
DECLARE
  order_row public.orders%ROWTYPE;
  payment_reference TEXT := upper(trim(p_reference));
BEGIN
  SELECT * INTO order_row FROM public.orders WHERE id=p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  IF order_row.payment_status='paid' AND order_row.payment_ref=payment_reference THEN RETURN p_order_id; END IF;
  IF order_row.payment_status<>'pending' OR order_row.status<>'awaiting_payment' THEN RAISE EXCEPTION 'invalid_transition'; END IF;
  IF payment_reference IS NULL OR payment_reference='' OR length(payment_reference)>100 THEN RAISE EXCEPTION 'invalid_input'; END IF;
  IF payment_reference LIKE 'DEMO-%' THEN RAISE EXCEPTION 'invalid_input'; END IF;
  IF EXISTS(SELECT 1 FROM public.orders WHERE payment_ref=payment_reference AND payment_status='paid') THEN RAISE EXCEPTION 'duplicate_payment'; END IF;
  BEGIN
    UPDATE public.orders SET payment_status='paid',status='confirmed',payment_ref=payment_reference,
      confirmed_by=p_admin_id,confirmed_at=CURRENT_TIMESTAMP WHERE id=p_order_id;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'duplicate_payment';
  END;
  PERFORM public.credit_paid_order(p_order_id);
  INSERT INTO public.admin_audit(admin_id,action,details)
  VALUES(p_admin_id,'payment_confirmed',jsonb_build_object('orderId',p_order_id,'reference',payment_reference)::TEXT);
  RETURN p_order_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_order_status(
  p_order_id BIGINT,
  p_status TEXT,
  p_admin_id BIGINT DEFAULT NULL
) RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
  order_row public.orders%ROWTYPE;
  item RECORD;
BEGIN
  SELECT * INTO order_row FROM public.orders WHERE id=p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  IF order_row.status=p_status THEN RETURN; END IF;
  IF p_status='cancelled' AND order_row.payment_status='pending' AND order_row.status='awaiting_payment' THEN
    FOR item IN SELECT variant_id,qty FROM public.order_items WHERE order_id=p_order_id LOOP
      UPDATE public.variants SET stock=stock+item.qty WHERE id=item.variant_id;
    END LOOP;
    UPDATE public.orders SET status='cancelled',payment_status='cancelled' WHERE id=p_order_id;
    IF p_admin_id IS NOT NULL THEN
      INSERT INTO public.admin_audit(admin_id,action,details)
      VALUES(p_admin_id,'order_cancelled',jsonb_build_object('orderId',p_order_id)::TEXT);
    END IF;
    RETURN;
  END IF;
  IF order_row.payment_status NOT IN ('paid','free','legacy') OR
     NOT ((order_row.status='confirmed' AND p_status='packed') OR
          (order_row.status='packed' AND p_status='dispatched') OR
          (order_row.status='dispatched' AND p_status='delivered')) THEN
    RAISE EXCEPTION 'invalid_transition';
  END IF;
  UPDATE public.orders SET status=p_status WHERE id=p_order_id;
  IF p_admin_id IS NOT NULL THEN
    INSERT INTO public.admin_audit(admin_id,action,details)
    VALUES(p_admin_id,'order_status',jsonb_build_object('orderId',p_order_id,'status',p_status)::TEXT);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.save_reward_settings(
  p_admin_id BIGINT,
  p_settings JSONB
) RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
  setting_pair RECORD;
  setting_key TEXT;
  setting_value TEXT;
BEGIN
  FOR setting_pair IN SELECT * FROM (VALUES
    ('required','required',1,100),('rewardUnits','reward_units',1,50),('maxRewards','max_rewards',0,1000)
  ) AS fields(request_key,db_key,min_value,max_value)
  LOOP
    IF p_settings ? setting_pair.request_key THEN
      IF jsonb_typeof(p_settings->setting_pair.request_key)<>'number' OR
         (p_settings->>setting_pair.request_key)::INTEGER<setting_pair.min_value OR
         (p_settings->>setting_pair.request_key)::INTEGER>setting_pair.max_value THEN RAISE EXCEPTION 'invalid_input'; END IF;
      INSERT INTO public.settings(key,value) VALUES(setting_pair.db_key,p_settings->>setting_pair.request_key)
      ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value;
    END IF;
  END LOOP;
  FOR setting_pair IN SELECT * FROM (VALUES
    ('ownCounts','own_counts'),('enabled','enabled'),('mixed','mixed')
  ) AS fields(request_key,db_key)
  LOOP
    IF p_settings ? setting_pair.request_key THEN
      IF jsonb_typeof(p_settings->setting_pair.request_key)<>'boolean' THEN RAISE EXCEPTION 'invalid_input'; END IF;
      INSERT INTO public.settings(key,value) VALUES(setting_pair.db_key,CASE WHEN (p_settings->>setting_pair.request_key)::BOOLEAN THEN '1' ELSE '0' END)
      ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value;
    END IF;
  END LOOP;
  IF p_settings ? 'paymentInstructions' THEN
    setting_value:=p_settings->>'paymentInstructions';
    IF setting_value IS NULL OR length(setting_value)>1000 THEN RAISE EXCEPTION 'invalid_input'; END IF;
    INSERT INTO public.settings(key,value) VALUES('payment_instructions',trim(setting_value))
    ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value;
  END IF;
  INSERT INTO public.admin_audit(admin_id,action,details)
  VALUES(p_admin_id,'settings',p_settings::TEXT);
END;
$$;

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
    COALESCE(p_product->>'description',''),
    COALESCE(p_product->>'description',''),
    COALESCE(p_product->>'description',''),
    COALESCE(p_product->>'imageUrl',''))
  RETURNING id INTO product_id;
  INSERT INTO public.variants(product_id,label_en,label_sw,label_zh,price_kes,stock)
  VALUES(product_id,variant_label,
    COALESCE(NULLIF(p_product->>'labelSw',''),variant_label),
    COALESCE(NULLIF(p_product->>'labelZh',''),variant_label),
    (p_product->>'priceKes')::INTEGER,(p_product->>'stock')::INTEGER);
  INSERT INTO public.admin_audit(admin_id,action,details)
  VALUES(p_admin_id,'product_create',jsonb_build_object('id',product_id)::TEXT);
  RETURN product_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.register_customer(
  p_name TEXT,
  p_email TEXT,
  p_phone TEXT,
  p_password_hash TEXT,
  p_lang TEXT,
  p_referral_code TEXT,
  p_referred_by_code TEXT,
  p_session_hash TEXT,
  p_session_expires BIGINT
) RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
  referrer_id BIGINT;
  user_row public.users%ROWTYPE;
BEGIN
  IF p_referred_by_code IS NOT NULL AND trim(p_referred_by_code)<>'' THEN
    SELECT id INTO referrer_id FROM public.users
    WHERE referral_code=upper(trim(p_referred_by_code)) AND role='customer';
    IF referrer_id IS NULL THEN RAISE EXCEPTION 'invalid_referral'; END IF;
  END IF;
  INSERT INTO public.users(name,email,phone,password_hash,lang,referral_code,referred_by)
  VALUES(trim(p_name),lower(trim(p_email)),p_phone,p_password_hash,p_lang,p_referral_code,referrer_id)
  RETURNING * INTO user_row;
  INSERT INTO public.sessions(token_hash,user_id,expires_at)
  VALUES(p_session_hash,user_row.id,p_session_expires);
  RETURN (to_jsonb(user_row)-'password_hash');
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'email_taken';
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_summary()
RETURNS JSONB
LANGUAGE SQL
STABLE
AS $$
  SELECT jsonb_build_object(
    'orders',(SELECT count(*) FROM public.orders),
    'revenueKes',(SELECT COALESCE(sum(total_kes),0) FROM public.orders WHERE payment_status='paid'),
    'pending',(SELECT count(*) FROM public.orders WHERE payment_status='pending'),
    'freeBottles',(SELECT COALESCE(sum(qty),0) FROM public.order_items WHERE is_free=1),
    'customers',(SELECT count(*) FROM public.users WHERE role='customer')
  );
$$;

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
    UPDATE public.products SET active=CASE WHEN (p_update->>'active')::BOOLEAN THEN 1 ELSE 0 END WHERE id=p_product_id;
  END IF;
  IF p_update ? 'imageUrl' THEN
    UPDATE public.products SET image_url=p_update->>'imageUrl' WHERE id=p_product_id;
  END IF;
  IF p_update ? 'name' OR p_update ? 'description' OR p_update ? 'category' THEN
    UPDATE public.products SET
      name_en=p_update->>'name',
      desc_en=p_update->>'description',
      category=p_update->>'category'
    WHERE id=p_product_id;
  END IF;
  IF p_update ? 'variants' THEN
    FOR variant_row IN SELECT value FROM jsonb_array_elements(p_update->'variants') LOOP
      UPDATE public.variants SET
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

REVOKE ALL ON FUNCTION public.bootstrap_app(TEXT,TEXT,TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.credit_paid_order(BIGINT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.place_order(BIGINT,JSONB,TEXT,TEXT,TEXT,TEXT,BOOLEAN) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_reward(BIGINT,BIGINT,BIGINT,TEXT,TEXT,TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.confirm_payment(BIGINT,TEXT,BIGINT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.update_order_status(BIGINT,TEXT,BIGINT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.save_reward_settings(BIGINT,JSONB) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.create_product(BIGINT,JSONB) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.register_customer(TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,BIGINT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_summary() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_update_product(BIGINT,BIGINT,JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bootstrap_app(TEXT,TEXT,TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.place_order(BIGINT,JSONB,TEXT,TEXT,TEXT,TEXT,BOOLEAN) TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_reward(BIGINT,BIGINT,BIGINT,TEXT,TEXT,TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.confirm_payment(BIGINT,TEXT,BIGINT) TO service_role;
GRANT EXECUTE ON FUNCTION public.update_order_status(BIGINT,TEXT,BIGINT) TO service_role;
GRANT EXECUTE ON FUNCTION public.credit_paid_order(BIGINT) TO service_role;
GRANT EXECUTE ON FUNCTION public.save_reward_settings(BIGINT,JSONB) TO service_role;
GRANT EXECUTE ON FUNCTION public.create_product(BIGINT,JSONB) TO service_role;
GRANT EXECUTE ON FUNCTION public.register_customer(TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,TEXT,BIGINT) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_summary() TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_update_product(BIGINT,BIGINT,JSONB) TO service_role;
