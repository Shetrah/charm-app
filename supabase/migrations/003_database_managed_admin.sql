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
  END IF;

  INSERT INTO public.settings(key,value) VALUES
    ('required','3'),('reward_units','1'),('max_rewards','3'),('own_counts','1'),('enabled','1'),('mixed','0'),('payment_instructions','')
  ON CONFLICT(key) DO NOTHING;

END;
$$;

REVOKE ALL ON FUNCTION public.bootstrap_app(TEXT,TEXT,TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bootstrap_app(TEXT,TEXT,TEXT) TO service_role;
