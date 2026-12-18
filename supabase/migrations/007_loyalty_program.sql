ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS loyalty_suspended BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS delivery_kes INTEGER NOT NULL DEFAULT 0 CHECK (delivery_kes >= 0),
  ADD COLUMN IF NOT EXISTS discount_kes INTEGER NOT NULL DEFAULT 0 CHECK (discount_kes >= 0);

CREATE TABLE IF NOT EXISTS public.loyalty_configuration (
  singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (singleton),
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  earn_spend_kes INTEGER NOT NULL DEFAULT 100 CHECK (earn_spend_kes BETWEEN 1 AND 1000000),
  earn_points INTEGER NOT NULL DEFAULT 0 CHECK (earn_points BETWEEN 0 AND 1000000),
  purchase_bonus_points INTEGER NOT NULL DEFAULT 0 CHECK (purchase_bonus_points BETWEEN 0 AND 1000000),
  registration_points INTEGER NOT NULL DEFAULT 0 CHECK (registration_points BETWEEN 0 AND 1000000),
  first_purchase_points INTEGER NOT NULL DEFAULT 0 CHECK (first_purchase_points BETWEEN 0 AND 1000000),
  referrer_points INTEGER NOT NULL DEFAULT 0 CHECK (referrer_points BETWEEN 0 AND 1000000),
  referred_points INTEGER NOT NULL DEFAULT 0 CHECK (referred_points BETWEEN 0 AND 1000000),
  referral_qualification TEXT NOT NULL DEFAULT 'first_purchase'
    CHECK (referral_qualification IN ('registration', 'first_purchase')),
  purchase_qualification TEXT NOT NULL DEFAULT 'payment'
    CHECK (purchase_qualification IN ('payment', 'delivery')),
  referral_min_order_kes INTEGER NOT NULL DEFAULT 0 CHECK (referral_min_order_kes >= 0),
  referral_max_per_customer INTEGER NOT NULL DEFAULT 0 CHECK (referral_max_per_customer >= 0),
  referral_valid_days INTEGER NOT NULL DEFAULT 0 CHECK (referral_valid_days >= 0),
  points_expire_days INTEGER NOT NULL DEFAULT 0 CHECK (points_expire_days >= 0),
  max_redemptions_per_user INTEGER NOT NULL DEFAULT 0 CHECK (max_redemptions_per_user >= 0),
  delivery_fee_kes INTEGER NOT NULL DEFAULT 0 CHECK (delivery_fee_kes >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO public.loyalty_configuration(singleton) VALUES(TRUE) ON CONFLICT(singleton) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.loyalty_rules (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 100),
  event_type TEXT NOT NULL CHECK (event_type IN (
    'purchase', 'registration', 'first_purchase', 'referral_registration', 'referral_purchase'
  )),
  product_id BIGINT REFERENCES public.products(id) ON DELETE CASCADE,
  category TEXT,
  points INTEGER NOT NULL DEFAULT 0 CHECK (points BETWEEN 0 AND 1000000),
  multiplier NUMERIC(8,3) NOT NULL DEFAULT 1 CHECK (multiplier BETWEEN 0 AND 1000),
  min_order_kes INTEGER NOT NULL DEFAULT 0 CHECK (min_order_kes >= 0),
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at > starts_at)
);

CREATE TABLE IF NOT EXISTS public.loyalty_campaigns (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 100),
  product_id BIGINT REFERENCES public.products(id) ON DELETE CASCADE,
  category TEXT,
  bonus_points INTEGER NOT NULL DEFAULT 0 CHECK (bonus_points BETWEEN 0 AND 1000000),
  multiplier NUMERIC(8,3) NOT NULL DEFAULT 1 CHECK (multiplier BETWEEN 1 AND 1000),
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at > starts_at)
);

CREATE TABLE IF NOT EXISTS public.loyalty_ledger (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id),
  points_delta INTEGER NOT NULL CHECK (points_delta <> 0),
  entry_type TEXT NOT NULL CHECK (entry_type IN (
    'purchase', 'registration', 'first_purchase', 'referral', 'campaign',
    'redemption', 'manual', 'reversal', 'expiry'
  )),
  status TEXT NOT NULL DEFAULT 'posted' CHECK (status IN ('pending', 'posted', 'void')),
  description TEXT NOT NULL DEFAULT '',
  order_id BIGINT REFERENCES public.orders(id) ON DELETE SET NULL,
  related_user_id BIGINT REFERENCES public.users(id) ON DELETE SET NULL,
  expires_at TIMESTAMPTZ,
  idempotency_key TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS loyalty_ledger_user_time_idx
  ON public.loyalty_ledger(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS loyalty_ledger_expiry_idx
  ON public.loyalty_ledger(user_id, expires_at) WHERE status = 'posted' AND points_delta > 0;

CREATE TABLE IF NOT EXISTS public.loyalty_referrals (
  id BIGSERIAL PRIMARY KEY,
  referrer_id BIGINT NOT NULL REFERENCES public.users(id),
  referred_id BIGINT NOT NULL UNIQUE REFERENCES public.users(id),
  status TEXT NOT NULL DEFAULT 'registered' CHECK (status IN ('registered', 'qualified', 'rewarded', 'expired')),
  order_id BIGINT REFERENCES public.orders(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  qualified_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS loyalty_referrals_referrer_idx
  ON public.loyalty_referrals(referrer_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.loyalty_rewards (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 100),
  description TEXT NOT NULL DEFAULT '' CHECK (length(description) <= 500),
  reward_type TEXT NOT NULL CHECK (reward_type IN (
    'fixed_discount', 'percentage_discount', 'free_product', 'free_delivery'
  )),
  points_cost INTEGER NOT NULL CHECK (points_cost BETWEEN 1 AND 100000000),
  discount_value INTEGER NOT NULL DEFAULT 0 CHECK (discount_value >= 0),
  product_id BIGINT REFERENCES public.products(id) ON DELETE RESTRICT,
  inventory_limit INTEGER NOT NULL DEFAULT 0 CHECK (inventory_limit >= 0),
  valid_days INTEGER NOT NULL DEFAULT 30 CHECK (valid_days BETWEEN 1 AND 3650),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (
    (reward_type = 'fixed_discount' AND discount_value > 0 AND product_id IS NULL) OR
    (reward_type = 'percentage_discount' AND discount_value BETWEEN 1 AND 90 AND product_id IS NULL) OR
    (reward_type = 'free_product' AND product_id IS NOT NULL AND discount_value = 0) OR
    (reward_type = 'free_delivery' AND discount_value = 0 AND product_id IS NULL)
  )
);

CREATE TABLE IF NOT EXISTS public.loyalty_vouchers (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id),
  reward_id BIGINT REFERENCES public.loyalty_rewards(id) ON DELETE SET NULL,
  code TEXT NOT NULL UNIQUE,
  reward_name TEXT NOT NULL,
  reward_type TEXT NOT NULL CHECK (reward_type IN (
    'fixed_discount', 'percentage_discount', 'free_product', 'free_delivery'
  )),
  discount_value INTEGER NOT NULL DEFAULT 0,
  product_id BIGINT REFERENCES public.products(id) ON DELETE RESTRICT,
  variant_id BIGINT REFERENCES public.variants(id) ON DELETE SET NULL,
  request_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'issued' CHECK (status IN ('issued', 'redeemed', 'expired', 'cancelled')),
  order_id BIGINT REFERENCES public.orders(id) ON DELETE SET NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS loyalty_voucher_request_idx
  ON public.loyalty_vouchers(user_id, request_key);
CREATE INDEX IF NOT EXISTS loyalty_vouchers_user_idx
  ON public.loyalty_vouchers(user_id, status, expires_at);

CREATE TABLE IF NOT EXISTS public.loyalty_notifications (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS loyalty_notifications_user_idx
  ON public.loyalty_notifications(user_id, created_at DESC);

ALTER TABLE public.loyalty_configuration ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loyalty_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loyalty_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loyalty_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loyalty_referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loyalty_rewards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loyalty_vouchers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loyalty_notifications ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.loyalty_add_entry(
  p_user_id BIGINT,
  p_points INTEGER,
  p_type TEXT,
  p_description TEXT,
  p_key TEXT,
  p_status TEXT DEFAULT 'posted',
  p_order_id BIGINT DEFAULT NULL,
  p_related_user_id BIGINT DEFAULT NULL,
  p_expires_at TIMESTAMPTZ DEFAULT NULL
) RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_points = 0 THEN RETURN; END IF;
  INSERT INTO public.loyalty_ledger(
    user_id, points_delta, entry_type, status, description, idempotency_key,
    order_id, related_user_id, expires_at
  ) VALUES (
    p_user_id, p_points, p_type, p_status, left(p_description, 240), p_key,
    p_order_id, p_related_user_id, p_expires_at
  ) ON CONFLICT(idempotency_key) DO NOTHING;
END;
$$;

CREATE OR REPLACE FUNCTION public.loyalty_notify(
  p_user_id BIGINT, p_kind TEXT, p_title TEXT, p_message TEXT
) RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.loyalty_notifications(user_id, kind, title, message)
  VALUES (p_user_id, left(p_kind, 40), left(p_title, 120), left(p_message, 500));
END;
$$;

CREATE OR REPLACE FUNCTION public.loyalty_award_registration()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE cfg public.loyalty_configuration%ROWTYPE;
BEGIN
  IF NEW.role <> 'customer' THEN RETURN NEW; END IF;
  SELECT * INTO cfg FROM public.loyalty_configuration WHERE singleton = TRUE;
  IF NOT FOUND OR NOT cfg.enabled OR NEW.loyalty_suspended THEN RETURN NEW; END IF;
  PERFORM public.loyalty_add_entry(
    NEW.id, cfg.registration_points, 'registration', 'Welcome points',
    'registration:' || NEW.id,
    'posted', NULL, NULL,
    CASE WHEN cfg.points_expire_days > 0 THEN CURRENT_TIMESTAMP + make_interval(days => cfg.points_expire_days) END
  );
  IF cfg.registration_points > 0 THEN
    PERFORM public.loyalty_notify(NEW.id, 'points', 'Welcome points', 'Points have been added to your wallet.');
  END IF;
  PERFORM public.loyalty_add_entry(
    NEW.id,
    round(rule.points * rule.multiplier)::INTEGER,
    'registration',
    rule.name,
    'registration-rule:' || NEW.id || ':' || rule.id,
    'posted',
    NULL,
    NULL,
    CASE WHEN cfg.points_expire_days > 0 THEN CURRENT_TIMESTAMP + make_interval(days => cfg.points_expire_days) END
  )
  FROM public.loyalty_rules rule
  WHERE rule.active AND rule.event_type = 'registration'
    AND (rule.starts_at IS NULL OR rule.starts_at <= CURRENT_TIMESTAMP)
    AND (rule.ends_at IS NULL OR rule.ends_at > CURRENT_TIMESTAMP);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS loyalty_registration_award ON public.users;
CREATE TRIGGER loyalty_registration_award
AFTER INSERT ON public.users
FOR EACH ROW EXECUTE FUNCTION public.loyalty_award_registration();

CREATE OR REPLACE FUNCTION public.loyalty_track_referral()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  cfg public.loyalty_configuration%ROWTYPE;
  referrer public.users%ROWTYPE;
BEGIN
  IF NEW.referred_by IS NULL OR NEW.role <> 'customer' THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.referred_by IS NOT NULL THEN RETURN NEW; END IF;
  SELECT * INTO cfg FROM public.loyalty_configuration WHERE singleton = TRUE;
  IF NOT FOUND OR NOT cfg.enabled THEN RETURN NEW; END IF;
  SELECT * INTO referrer FROM public.users WHERE id = NEW.referred_by AND role = 'customer';
  IF NOT FOUND THEN RETURN NEW; END IF;
  INSERT INTO public.loyalty_referrals(referrer_id, referred_id)
  VALUES(referrer.id, NEW.id) ON CONFLICT(referred_id) DO NOTHING;
  IF cfg.referral_qualification = 'registration' THEN
    IF cfg.referral_max_per_customer = 0 OR (
      SELECT count(*) FROM public.loyalty_referrals
      WHERE referrer_id = referrer.id AND status = 'rewarded'
    ) < cfg.referral_max_per_customer THEN
      UPDATE public.loyalty_referrals
      SET status = 'rewarded', qualified_at = CURRENT_TIMESTAMP
      WHERE referred_id = NEW.id AND status = 'registered';
      PERFORM public.loyalty_add_entry(
        referrer.id, cfg.referrer_points, 'referral', 'Referral registration',
        'referral-registration:referrer:' || NEW.id, 'posted', NULL, NEW.id,
        CASE WHEN cfg.points_expire_days > 0 THEN CURRENT_TIMESTAMP + make_interval(days => cfg.points_expire_days) END
      );
      PERFORM public.loyalty_add_entry(
        NEW.id, cfg.referred_points, 'referral', 'Referral welcome',
        'referral-registration:referred:' || NEW.id, 'posted', NULL, referrer.id,
        CASE WHEN cfg.points_expire_days > 0 THEN CURRENT_TIMESTAMP + make_interval(days => cfg.points_expire_days) END
      );
      PERFORM public.loyalty_notify(referrer.id, 'referral', 'Referral joined', 'A customer joined using your referral code.');
      PERFORM public.loyalty_add_entry(
        referrer.id,
        round(rule.points * rule.multiplier)::INTEGER,
        'referral',
        rule.name,
        'referral-registration-rule:' || NEW.id || ':' || rule.id,
        'posted',
        NULL,
        NEW.id,
        CASE WHEN cfg.points_expire_days > 0 THEN CURRENT_TIMESTAMP + make_interval(days => cfg.points_expire_days) END
      )
      FROM public.loyalty_rules rule
      WHERE rule.active AND rule.event_type = 'referral_registration'
        AND (rule.starts_at IS NULL OR rule.starts_at <= CURRENT_TIMESTAMP)
        AND (rule.ends_at IS NULL OR rule.ends_at > CURRENT_TIMESTAMP);
    ELSE
      UPDATE public.loyalty_referrals SET status = 'qualified'
      WHERE referred_id = NEW.id AND status = 'registered';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS loyalty_referral_track ON public.users;
CREATE TRIGGER loyalty_referral_track
AFTER INSERT OR UPDATE ON public.users
FOR EACH ROW EXECUTE FUNCTION public.loyalty_track_referral();

CREATE OR REPLACE FUNCTION public.loyalty_award_order(p_order_id BIGINT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  order_row public.orders%ROWTYPE;
  buyer public.users%ROWTYPE;
  cfg public.loyalty_configuration%ROWTYPE;
  item RECORD;
  item_rule RECORD;
  campaign_row RECORD;
  points_value INTEGER;
  has_earned_points BOOLEAN;
  purchase_status TEXT;
  first_purchase BOOLEAN;
  referral_row public.loyalty_referrals%ROWTYPE;
  eligible_count INTEGER;
BEGIN
  SELECT * INTO order_row FROM public.orders WHERE id = p_order_id;
  IF NOT FOUND OR order_row.payment_status <> 'paid' THEN RETURN; END IF;
  SELECT * INTO buyer FROM public.users WHERE id = order_row.user_id;
  SELECT * INTO cfg FROM public.loyalty_configuration WHERE singleton = TRUE;
  IF NOT FOUND OR NOT cfg.enabled OR buyer.loyalty_suspended THEN RETURN; END IF;
  purchase_status := CASE WHEN cfg.purchase_qualification = 'delivery' AND order_row.status <> 'delivered'
    THEN 'pending' ELSE 'posted' END;
  first_purchase := NOT EXISTS (
    SELECT 1 FROM public.orders
    WHERE user_id = buyer.id AND payment_status = 'paid' AND status <> 'refunded' AND id <> order_row.id
  );
  SELECT floor(GREATEST(order_row.total_kes - COALESCE(order_row.delivery_kes, 0), 0)::NUMERIC
    / cfg.earn_spend_kes)::INTEGER * cfg.earn_points
    + cfg.purchase_bonus_points
  INTO points_value;
  PERFORM public.loyalty_add_entry(
    buyer.id, points_value, 'purchase', 'Purchase order #' || order_row.id,
    'purchase:' || order_row.id, purchase_status, order_row.id, NULL,
    CASE WHEN cfg.points_expire_days > 0
      THEN CURRENT_TIMESTAMP + make_interval(days => cfg.points_expire_days) END
  );
  IF first_purchase THEN
    PERFORM public.loyalty_add_entry(
      buyer.id, cfg.first_purchase_points, 'first_purchase', 'First purchase bonus',
      'first-purchase:' || buyer.id, purchase_status, order_row.id, NULL,
      CASE WHEN cfg.points_expire_days > 0
        THEN CURRENT_TIMESTAMP + make_interval(days => cfg.points_expire_days) END
    );
    PERFORM public.loyalty_add_entry(
      buyer.id,
      round(rule.points * rule.multiplier)::INTEGER,
      'first_purchase',
      rule.name,
      'first-purchase-rule:' || order_row.id || ':' || rule.id,
      purchase_status,
      order_row.id,
      NULL,
      CASE WHEN cfg.points_expire_days > 0 THEN CURRENT_TIMESTAMP + make_interval(days => cfg.points_expire_days) END
    )
    FROM public.loyalty_rules rule
    WHERE rule.active AND rule.event_type = 'first_purchase'
      AND order_row.total_kes >= rule.min_order_kes
      AND (rule.product_id IS NULL OR EXISTS (
        SELECT 1 FROM public.order_items item_row
        WHERE item_row.order_id = order_row.id AND item_row.product_id = rule.product_id AND item_row.is_free = 0
      ))
      AND (rule.category IS NULL OR EXISTS (
        SELECT 1 FROM public.order_items item_row
        JOIN public.products product_row ON product_row.id = item_row.product_id
        WHERE item_row.order_id = order_row.id AND product_row.category = rule.category AND item_row.is_free = 0
      ))
      AND (rule.starts_at IS NULL OR rule.starts_at <= CURRENT_TIMESTAMP)
      AND (rule.ends_at IS NULL OR rule.ends_at > CURRENT_TIMESTAMP);
  END IF;

  FOR item IN
    SELECT oi.product_id, oi.qty, oi.unit_price_kes, p.category
    FROM public.order_items oi JOIN public.products p ON p.id = oi.product_id
    WHERE oi.order_id = order_row.id AND oi.is_free = 0 AND oi.unit_price_kes > 0
  LOOP
    FOR item_rule IN
      SELECT r.id, r.points, r.multiplier
      FROM public.loyalty_rules r
      WHERE r.active AND r.event_type = 'purchase'
        AND (r.product_id IS NULL OR r.product_id = item.product_id)
        AND (r.category IS NULL OR r.category = item.category)
        AND order_row.total_kes >= r.min_order_kes
        AND (r.starts_at IS NULL OR r.starts_at <= CURRENT_TIMESTAMP)
        AND (r.ends_at IS NULL OR r.ends_at > CURRENT_TIMESTAMP)
    LOOP
      points_value := round(item_rule.points * item_rule.multiplier)::INTEGER
        + floor((item.unit_price_kes * item.qty)::NUMERIC / cfg.earn_spend_kes
          * cfg.earn_points * (item_rule.multiplier - 1))::INTEGER;
      PERFORM public.loyalty_add_entry(
        buyer.id, points_value, 'purchase', 'Product or category purchase rule',
        'purchase-rule:' || order_row.id || ':' || item_rule.id || ':' || item.product_id,
        purchase_status, order_row.id, NULL,
        CASE WHEN cfg.points_expire_days > 0
          THEN CURRENT_TIMESTAMP + make_interval(days => cfg.points_expire_days) END
      );
    END LOOP;
    FOR campaign_row IN
      SELECT c.id, c.bonus_points, c.multiplier
      FROM public.loyalty_campaigns c
      WHERE c.active
        AND (c.product_id IS NULL OR c.product_id = item.product_id)
        AND (c.category IS NULL OR c.category = item.category)
        AND (c.starts_at IS NULL OR c.starts_at <= CURRENT_TIMESTAMP)
        AND (c.ends_at IS NULL OR c.ends_at > CURRENT_TIMESTAMP)
    LOOP
      points_value := campaign_row.bonus_points + floor((item.unit_price_kes * item.qty)::NUMERIC / cfg.earn_spend_kes
        * cfg.earn_points * (campaign_row.multiplier - 1))::INTEGER;
      PERFORM public.loyalty_add_entry(
        buyer.id, points_value, 'campaign', 'Campaign bonus',
        'campaign:' || order_row.id || ':' || campaign_row.id || ':' || item.product_id,
        purchase_status, order_row.id, NULL,
        CASE WHEN cfg.points_expire_days > 0
          THEN CURRENT_TIMESTAMP + make_interval(days => cfg.points_expire_days) END
      );
    END LOOP;
  END LOOP;

  IF cfg.referral_qualification = 'first_purchase' AND buyer.referred_by IS NOT NULL
     AND order_row.total_kes >= cfg.referral_min_order_kes THEN
    SELECT * INTO referral_row FROM public.loyalty_referrals WHERE referred_id = buyer.id;
    IF NOT FOUND THEN
      INSERT INTO public.loyalty_referrals(referrer_id, referred_id)
      VALUES(buyer.referred_by, buyer.id) ON CONFLICT(referred_id) DO NOTHING;
      SELECT * INTO referral_row FROM public.loyalty_referrals WHERE referred_id = buyer.id;
    END IF;
    SELECT * INTO referral_row FROM public.loyalty_referrals
    WHERE referred_id = buyer.id FOR UPDATE;
    IF cfg.referral_valid_days > 0 AND
       referral_row.created_at + make_interval(days => cfg.referral_valid_days) < CURRENT_TIMESTAMP THEN
      UPDATE public.loyalty_referrals SET status = 'expired' WHERE id = referral_row.id;
      RETURN;
    END IF;
    IF FOUND AND referral_row.status = 'registered' THEN
      SELECT count(*) INTO eligible_count FROM public.loyalty_referrals
      WHERE referrer_id = referral_row.referrer_id AND status = 'rewarded';
      IF cfg.referral_max_per_customer = 0 OR eligible_count < cfg.referral_max_per_customer THEN
        UPDATE public.loyalty_referrals
        SET status = 'rewarded', order_id = order_row.id, qualified_at = CURRENT_TIMESTAMP
        WHERE id = referral_row.id;
        PERFORM public.loyalty_add_entry(
          referral_row.referrer_id, cfg.referrer_points, 'referral', 'Qualified referral',
          'referral-order:referrer:' || buyer.id, purchase_status, order_row.id, buyer.id,
          CASE WHEN cfg.points_expire_days > 0
            THEN CURRENT_TIMESTAMP + make_interval(days => cfg.points_expire_days) END
        );
        PERFORM public.loyalty_add_entry(
          buyer.id, cfg.referred_points, 'referral', 'First purchase referral bonus',
          'referral-order:referred:' || buyer.id, purchase_status, order_row.id, referral_row.referrer_id,
          CASE WHEN cfg.points_expire_days > 0
            THEN CURRENT_TIMESTAMP + make_interval(days => cfg.points_expire_days) END
        );
        PERFORM public.loyalty_notify(referral_row.referrer_id, 'referral', 'Referral qualified', 'A referred customer completed a qualifying purchase.');
        PERFORM public.loyalty_add_entry(
          referral_row.referrer_id,
          round(rule.points * rule.multiplier)::INTEGER,
          'referral',
          rule.name,
          'referral-purchase-rule:' || order_row.id || ':' || rule.id,
          purchase_status,
          order_row.id,
          buyer.id,
          CASE WHEN cfg.points_expire_days > 0 THEN CURRENT_TIMESTAMP + make_interval(days => cfg.points_expire_days) END
        )
        FROM public.loyalty_rules rule
        WHERE rule.active AND rule.event_type = 'referral_purchase'
          AND order_row.total_kes >= rule.min_order_kes
          AND (rule.product_id IS NULL OR EXISTS (
            SELECT 1 FROM public.order_items item_row
            WHERE item_row.order_id = order_row.id AND item_row.product_id = rule.product_id AND item_row.is_free = 0
          ))
          AND (rule.category IS NULL OR EXISTS (
            SELECT 1 FROM public.order_items item_row
            JOIN public.products product_row ON product_row.id = item_row.product_id
            WHERE item_row.order_id = order_row.id AND product_row.category = rule.category AND item_row.is_free = 0
          ))
          AND (rule.starts_at IS NULL OR rule.starts_at <= CURRENT_TIMESTAMP)
          AND (rule.ends_at IS NULL OR rule.ends_at > CURRENT_TIMESTAMP);
      ELSE
        UPDATE public.loyalty_referrals SET status = 'qualified', order_id = order_row.id,
          qualified_at = CURRENT_TIMESTAMP WHERE id = referral_row.id;
      END IF;
    END IF;
  END IF;
  SELECT EXISTS (
    SELECT 1 FROM public.loyalty_ledger
    WHERE user_id = buyer.id AND order_id = order_row.id AND points_delta > 0
  ) INTO has_earned_points;
  IF has_earned_points THEN
    PERFORM public.loyalty_notify(buyer.id, 'points', 'Points earned', 'Your order has added points to your Charm wallet.');
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.loyalty_order_event()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.payment_status = 'paid' AND OLD.payment_status IS DISTINCT FROM 'paid' THEN
    PERFORM public.loyalty_award_order(NEW.id);
  END IF;
  IF NEW.status = 'delivered' AND OLD.status IS DISTINCT FROM 'delivered' THEN
    UPDATE public.loyalty_ledger
    SET status = 'posted'
    WHERE order_id = NEW.id AND status = 'pending' AND points_delta > 0;
  END IF;
  IF NEW.status = 'cancelled' AND OLD.status IS DISTINCT FROM 'cancelled' THEN
    UPDATE public.loyalty_vouchers
    SET status = CASE WHEN expires_at > CURRENT_TIMESTAMP THEN 'issued' ELSE 'expired' END,
        order_id = NULL
    WHERE order_id = NEW.id AND status = 'redeemed';
  END IF;
  IF NEW.payment_status = 'refunded' AND OLD.payment_status IS DISTINCT FROM 'refunded' THEN
    UPDATE public.loyalty_ledger
    SET status = 'void'
    WHERE order_id = NEW.id AND status = 'pending' AND points_delta > 0;
    INSERT INTO public.loyalty_ledger(
      user_id, points_delta, entry_type, status, description, order_id, idempotency_key
    )
    SELECT entry.user_id, -entry.points_delta, 'reversal', 'posted',
      'Refund reversal for order #' || NEW.id, NEW.id, 'refund:' || entry.id
    FROM public.loyalty_ledger entry
    WHERE entry.order_id = NEW.id AND entry.points_delta > 0 AND entry.status = 'posted'
      AND entry.entry_type IN ('purchase', 'first_purchase', 'referral', 'campaign')
    ON CONFLICT(idempotency_key) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS loyalty_order_event_trigger ON public.orders;
CREATE TRIGGER loyalty_order_event_trigger
AFTER UPDATE OF payment_status, status ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.loyalty_order_event();

CREATE OR REPLACE FUNCTION public.loyalty_expire_points(p_user_id BIGINT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.loyalty_ledger(
    user_id, points_delta, entry_type, status, description, idempotency_key
  )
  SELECT entry.user_id, -entry.points_delta, 'expiry', 'posted',
    'Expired points', 'expiry:' || entry.id
  FROM public.loyalty_ledger entry
  WHERE entry.user_id = p_user_id AND entry.status = 'posted'
    AND entry.points_delta > 0 AND entry.expires_at <= CURRENT_TIMESTAMP
  ON CONFLICT(idempotency_key) DO NOTHING;
  UPDATE public.loyalty_vouchers SET status = 'expired'
  WHERE user_id = p_user_id AND status = 'issued' AND expires_at <= CURRENT_TIMESTAMP;
END;
$$;

CREATE OR REPLACE FUNCTION public.loyalty_wallet(p_user_id BIGINT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE result JSONB;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = p_user_id AND role = 'customer') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  PERFORM public.loyalty_expire_points(p_user_id);
  SELECT jsonb_build_object(
    'enabled', cfg.enabled,
    'suspended', usr.loyalty_suspended,
    'balance', GREATEST(COALESCE(sum(entry.points_delta) FILTER (
      WHERE entry.status = 'posted'
    ), 0), 0),
    'pending', COALESCE(sum(entry.points_delta) FILTER (
      WHERE entry.status = 'pending' AND entry.points_delta > 0
    ), 0),
    'ledger', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', recent.id, 'points', recent.points_delta, 'type', recent.entry_type,
        'status', recent.status, 'description', recent.description,
        'createdAt', recent.created_at, 'expiresAt', recent.expires_at
      ) ORDER BY recent.created_at DESC)
      FROM (SELECT * FROM public.loyalty_ledger WHERE user_id = p_user_id ORDER BY created_at DESC LIMIT 50) recent
    ), '[]'::JSONB),
    'vouchers', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', voucher.id, 'code', voucher.code, 'name', voucher.reward_name,
        'type', voucher.reward_type, 'value', voucher.discount_value,
        'status', voucher.status, 'expiresAt', voucher.expires_at
      ) ORDER BY voucher.issued_at DESC)
      FROM public.loyalty_vouchers voucher
      WHERE voucher.user_id = p_user_id AND voucher.status IN ('issued', 'redeemed')
    ), '[]'::JSONB),
    'referrals', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'name', referred.name, 'status', referral.status, 'createdAt', referral.created_at
      ) ORDER BY referral.created_at DESC)
      FROM public.loyalty_referrals referral
      JOIN public.users referred ON referred.id = referral.referred_id
      WHERE referral.referrer_id = p_user_id
    ), '[]'::JSONB),
    'notifications', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', note.id, 'kind', note.kind, 'title', note.title,
        'message', note.message, 'readAt', note.read_at, 'createdAt', note.created_at
      ) ORDER BY note.created_at DESC)
      FROM (SELECT * FROM public.loyalty_notifications
        WHERE user_id = p_user_id ORDER BY created_at DESC LIMIT 30) note
    ), '[]'::JSONB)
  ) INTO result
  FROM public.users usr
  CROSS JOIN public.loyalty_configuration cfg
  LEFT JOIN public.loyalty_ledger entry ON entry.user_id = p_user_id
  WHERE usr.id = p_user_id AND cfg.singleton = TRUE
  GROUP BY usr.loyalty_suspended, cfg.enabled;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.loyalty_redeem(
  p_user_id BIGINT,
  p_reward_id BIGINT,
  p_variant_id BIGINT,
  p_request_key TEXT
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  usr public.users%ROWTYPE;
  cfg public.loyalty_configuration%ROWTYPE;
  reward public.loyalty_rewards%ROWTYPE;
  variant public.variants%ROWTYPE;
  voucher public.loyalty_vouchers%ROWTYPE;
  balance INTEGER;
  redeemed_count INTEGER;
  issued_count INTEGER;
  voucher_code TEXT;
BEGIN
  IF p_request_key IS NULL OR length(p_request_key) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'invalid_input'; END IF;
  SELECT * INTO usr FROM public.users WHERE id = p_user_id AND role = 'customer' FOR UPDATE;
  IF NOT FOUND OR usr.loyalty_suspended THEN RAISE EXCEPTION 'forbidden'; END IF;
  SELECT * INTO cfg FROM public.loyalty_configuration WHERE singleton = TRUE;
  IF NOT FOUND OR NOT cfg.enabled THEN RAISE EXCEPTION 'loyalty_paused'; END IF;
  SELECT * INTO voucher FROM public.loyalty_vouchers
  WHERE user_id = p_user_id AND request_key = p_request_key;
  IF FOUND THEN
    IF voucher.reward_id IS DISTINCT FROM p_reward_id THEN RAISE EXCEPTION 'invalid_input'; END IF;
    RETURN to_jsonb(voucher);
  END IF;
  SELECT * INTO reward FROM public.loyalty_rewards
  WHERE id = p_reward_id AND active = TRUE FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  IF cfg.max_redemptions_per_user > 0 THEN
    SELECT count(*) INTO redeemed_count FROM public.loyalty_ledger
    WHERE user_id = p_user_id AND entry_type = 'redemption';
    IF redeemed_count >= cfg.max_redemptions_per_user THEN RAISE EXCEPTION 'redemption_limit'; END IF;
  END IF;
  IF reward.inventory_limit > 0 THEN
    SELECT count(*) INTO issued_count FROM public.loyalty_vouchers
    WHERE reward_id = reward.id AND status <> 'cancelled';
    IF issued_count >= reward.inventory_limit THEN RAISE EXCEPTION 'reward_sold_out'; END IF;
  END IF;
  IF reward.reward_type = 'free_product' THEN
    SELECT * INTO variant FROM public.variants
    WHERE id = p_variant_id AND product_id = reward.product_id AND stock > 0 FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'invalid_variant'; END IF;
  ELSIF p_variant_id IS NOT NULL THEN
    RAISE EXCEPTION 'invalid_input';
  END IF;
  PERFORM public.loyalty_expire_points(p_user_id);
  SELECT GREATEST(COALESCE(sum(points_delta) FILTER (WHERE status = 'posted'), 0), 0)
    INTO balance FROM public.loyalty_ledger WHERE user_id = p_user_id;
  IF balance < reward.points_cost THEN RAISE EXCEPTION 'insufficient_points'; END IF;
  voucher_code := 'CH' || upper(substr(md5(random()::TEXT || clock_timestamp()::TEXT), 1, 12));
  INSERT INTO public.loyalty_vouchers(
    user_id, reward_id, code, reward_name, reward_type, discount_value, product_id, variant_id,
    request_key, expires_at
  ) VALUES (
    p_user_id, reward.id, voucher_code, reward.name, reward.reward_type,
    reward.discount_value, reward.product_id, p_variant_id, p_request_key,
    CURRENT_TIMESTAMP + make_interval(days => reward.valid_days)
  ) RETURNING * INTO voucher;
  PERFORM public.loyalty_add_entry(
    p_user_id, -reward.points_cost, 'redemption', 'Redeemed: ' || reward.name,
    'redeem:' || p_user_id || ':' || p_request_key, 'posted', NULL, NULL, NULL
  );
  PERFORM public.loyalty_notify(p_user_id, 'reward', 'Reward redeemed', 'Your reward voucher is ready to use.');
  RETURN to_jsonb(voucher);
END;
$$;

CREATE OR REPLACE FUNCTION public.place_order_with_voucher(
  p_user_id BIGINT,
  p_lines JSONB,
  p_delivery TEXT,
  p_request_key TEXT,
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
  order_id BIGINT;
  order_row public.orders%ROWTYPE;
  voucher public.loyalty_vouchers%ROWTYPE;
  variant public.variants%ROWTYPE;
  cfg public.loyalty_configuration%ROWTYPE;
  discount INTEGER := 0;
  total_value INTEGER;
BEGIN
  SELECT id INTO order_id FROM public.orders
  WHERE user_id = p_user_id AND request_key = p_request_key;
  IF FOUND THEN RETURN order_id; END IF;
  IF p_voucher_id IS NOT NULL THEN
    SELECT * INTO voucher FROM public.loyalty_vouchers
    WHERE id = p_voucher_id AND user_id = p_user_id AND status = 'issued'
      AND expires_at > CURRENT_TIMESTAMP FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'voucher_invalid'; END IF;
  END IF;
  SELECT * INTO cfg FROM public.loyalty_configuration WHERE singleton = TRUE;
  order_id := public.place_order(
    p_user_id, p_lines, p_delivery, p_request_key, p_ref, p_payment_ref, FALSE
  );
  SELECT * INTO order_row FROM public.orders WHERE id = order_id FOR UPDATE;
  IF order_row.payment_status <> 'pending' THEN RETURN order_id; END IF;
  total_value := order_row.total_kes + cfg.delivery_fee_kes;
  IF p_voucher_id IS NOT NULL THEN
    CASE voucher.reward_type
      WHEN 'fixed_discount' THEN discount := LEAST(total_value, voucher.discount_value);
      WHEN 'percentage_discount' THEN discount := LEAST(
        order_row.total_kes, round(order_row.total_kes * voucher.discount_value / 100.0)::INTEGER
      );
      WHEN 'free_delivery' THEN discount := cfg.delivery_fee_kes;
      WHEN 'free_product' THEN
        SELECT * INTO variant FROM public.variants
        WHERE id = voucher.variant_id AND product_id = voucher.product_id AND stock > 0 FOR UPDATE;
        IF NOT FOUND THEN RAISE EXCEPTION 'out_of_stock'; END IF;
        UPDATE public.variants SET stock = stock - 1 WHERE id = variant.id AND stock > 0;
        IF NOT FOUND THEN RAISE EXCEPTION 'out_of_stock'; END IF;
        INSERT INTO public.order_items(order_id, product_id, variant_id, qty, unit_price_kes, is_free)
        VALUES(order_id, voucher.product_id, variant.id, 1, 0, 1);
      ELSE RAISE EXCEPTION 'voucher_invalid';
    END CASE;
    UPDATE public.loyalty_vouchers
      SET status = 'redeemed', order_id = order_row.id
      WHERE id = voucher.id AND status = 'issued';
    IF NOT FOUND THEN RAISE EXCEPTION 'voucher_invalid'; END IF;
  END IF;
  total_value := GREATEST(0, total_value - discount);
  UPDATE public.orders
  SET total_kes = total_value, delivery_kes = cfg.delivery_fee_kes,
      discount_kes = discount,
      payment_status = CASE WHEN total_value = 0 THEN 'free' ELSE 'pending' END,
      status = CASE WHEN total_value = 0 THEN 'confirmed' ELSE 'awaiting_payment' END
  WHERE id = order_row.id;
  IF p_demo AND total_value > 0 THEN
    UPDATE public.orders
    SET payment_status = 'paid', status = 'confirmed', payment_ref = 'DEMO-' || order_id,
      confirmed_at = CURRENT_TIMESTAMP
    WHERE id = order_id;
    PERFORM public.credit_paid_order(order_id);
  END IF;
  RETURN order_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_save_loyalty_configuration(
  p_admin_id BIGINT, p_config JSONB
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE saved public.loyalty_configuration%ROWTYPE;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = p_admin_id AND role = 'admin') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  UPDATE public.loyalty_configuration SET
    enabled = COALESCE((p_config->>'enabled')::BOOLEAN, enabled),
    earn_spend_kes = COALESCE((p_config->>'earnSpendKes')::INTEGER, earn_spend_kes),
    earn_points = COALESCE((p_config->>'earnPoints')::INTEGER, earn_points),
    purchase_bonus_points = COALESCE((p_config->>'purchaseBonusPoints')::INTEGER, purchase_bonus_points),
    registration_points = COALESCE((p_config->>'registrationPoints')::INTEGER, registration_points),
    first_purchase_points = COALESCE((p_config->>'firstPurchasePoints')::INTEGER, first_purchase_points),
    referrer_points = COALESCE((p_config->>'referrerPoints')::INTEGER, referrer_points),
    referred_points = COALESCE((p_config->>'referredPoints')::INTEGER, referred_points),
    referral_qualification = COALESCE(p_config->>'referralQualification', referral_qualification),
    purchase_qualification = COALESCE(p_config->>'purchaseQualification', purchase_qualification),
    referral_min_order_kes = COALESCE((p_config->>'referralMinOrderKes')::INTEGER, referral_min_order_kes),
    referral_max_per_customer = COALESCE((p_config->>'referralMaxPerCustomer')::INTEGER, referral_max_per_customer),
    referral_valid_days = COALESCE((p_config->>'referralValidDays')::INTEGER, referral_valid_days),
    points_expire_days = COALESCE((p_config->>'pointsExpireDays')::INTEGER, points_expire_days),
    max_redemptions_per_user = COALESCE((p_config->>'maxRedemptionsPerUser')::INTEGER, max_redemptions_per_user),
    delivery_fee_kes = COALESCE((p_config->>'deliveryFeeKes')::INTEGER, delivery_fee_kes),
    updated_at = CURRENT_TIMESTAMP
  WHERE singleton = TRUE
  RETURNING * INTO saved;
  INSERT INTO public.admin_audit(admin_id, action, details)
  VALUES(p_admin_id, 'loyalty_configuration', p_config::TEXT);
  RETURN to_jsonb(saved);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_adjust_loyalty_points(
  p_admin_id BIGINT, p_user_id BIGINT, p_points INTEGER, p_reason TEXT
) RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = p_admin_id AND role = 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  IF p_points = 0 OR abs(p_points) > 1000000 OR length(trim(p_reason)) NOT BETWEEN 1 AND 240 THEN RAISE EXCEPTION 'invalid_input'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = p_user_id AND role = 'customer') THEN RAISE EXCEPTION 'not_found'; END IF;
  PERFORM public.loyalty_add_entry(
    p_user_id, p_points, 'manual', trim(p_reason),
    'manual:' || gen_random_uuid()::TEXT, 'posted'
  );
  PERFORM public.loyalty_notify(p_user_id, 'adjustment', 'Wallet adjusted', 'An administrator updated your points balance.');
  INSERT INTO public.admin_audit(admin_id, action, details)
  VALUES(p_admin_id, 'loyalty_adjustment', jsonb_build_object('userId', p_user_id, 'points', p_points, 'reason', p_reason)::TEXT);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_refund_order(
  p_admin_id BIGINT, p_order_id BIGINT, p_reason TEXT
) RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE order_row public.orders%ROWTYPE;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = p_admin_id AND role = 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  IF length(trim(p_reason)) NOT BETWEEN 1 AND 240 THEN RAISE EXCEPTION 'invalid_input'; END IF;
  SELECT * INTO order_row FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  IF order_row.payment_status <> 'paid' OR order_row.status IN ('cancelled', 'refunded') THEN RAISE EXCEPTION 'invalid_transition'; END IF;
  UPDATE public.orders SET payment_status = 'refunded', status = 'refunded' WHERE id = p_order_id;
  INSERT INTO public.admin_audit(admin_id, action, details)
  VALUES(p_admin_id, 'order_refund_recorded', jsonb_build_object(
    'orderId', p_order_id, 'reason', trim(p_reason), 'note', 'Record only; external payment refund must be completed separately.'
  )::TEXT);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_loyalty_analytics(p_admin_id BIGINT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE result JSONB;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = p_admin_id AND role = 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  SELECT jsonb_build_object(
    'customers', (SELECT count(*) FROM public.users WHERE role = 'customer'),
    'participants', (SELECT count(DISTINCT user_id) FROM public.loyalty_ledger),
    'pointsIssued', COALESCE((SELECT sum(points_delta) FROM public.loyalty_ledger WHERE points_delta > 0 AND status IN ('posted','pending')), 0),
    'pointsRedeemed', COALESCE((SELECT -sum(points_delta) FROM public.loyalty_ledger WHERE entry_type = 'redemption'), 0),
    'pointsReversed', COALESCE((SELECT -sum(points_delta) FROM public.loyalty_ledger WHERE entry_type IN ('reversal','expiry')), 0),
    'activeVouchers', (SELECT count(*) FROM public.loyalty_vouchers WHERE status = 'issued' AND expires_at > CURRENT_TIMESTAMP),
    'rewardsRedeemed', (SELECT count(*) FROM public.loyalty_ledger WHERE entry_type = 'redemption'),
    'referralsQualified', (SELECT count(*) FROM public.loyalty_referrals WHERE status = 'rewarded'),
    'monthly', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('month', month, 'earned', earned, 'redeemed', redeemed) ORDER BY month)
      FROM (
        SELECT date_trunc('month', created_at)::DATE AS month,
          sum(points_delta) FILTER (WHERE points_delta > 0) AS earned,
          -sum(points_delta) FILTER (WHERE entry_type = 'redemption') AS redeemed
        FROM public.loyalty_ledger
        WHERE created_at >= date_trunc('month', CURRENT_DATE) - INTERVAL '11 months'
        GROUP BY date_trunc('month', created_at)
      ) monthly_rows
    ), '[]'::JSONB)
  ) INTO result;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.loyalty_protect_redeemed_variant()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.loyalty_vouchers
    WHERE variant_id = OLD.id AND status = 'issued' AND expires_at > CURRENT_TIMESTAMP
  ) THEN
    RAISE EXCEPTION 'variant_reward_voucher';
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS loyalty_protect_variant_delete ON public.variants;
CREATE TRIGGER loyalty_protect_variant_delete
BEFORE DELETE ON public.variants
FOR EACH ROW EXECUTE FUNCTION public.loyalty_protect_redeemed_variant();

REVOKE ALL ON FUNCTION public.loyalty_add_entry(BIGINT, INTEGER, TEXT, TEXT, TEXT, TEXT, BIGINT, BIGINT, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.loyalty_notify(BIGINT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.loyalty_award_registration() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.loyalty_track_referral() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.loyalty_award_order(BIGINT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.loyalty_order_event() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.loyalty_expire_points(BIGINT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.loyalty_wallet(BIGINT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.loyalty_redeem(BIGINT, BIGINT, BIGINT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.place_order_with_voucher(BIGINT, JSONB, TEXT, TEXT, TEXT, TEXT, BOOLEAN, BIGINT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_save_loyalty_configuration(BIGINT, JSONB) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_adjust_loyalty_points(BIGINT, BIGINT, INTEGER, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_refund_order(BIGINT, BIGINT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_loyalty_analytics(BIGINT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.loyalty_protect_redeemed_variant() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.loyalty_add_entry(BIGINT, INTEGER, TEXT, TEXT, TEXT, TEXT, BIGINT, BIGINT, TIMESTAMPTZ) TO service_role;
GRANT EXECUTE ON FUNCTION public.loyalty_notify(BIGINT, TEXT, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.loyalty_award_registration() TO service_role;
GRANT EXECUTE ON FUNCTION public.loyalty_track_referral() TO service_role;
GRANT EXECUTE ON FUNCTION public.loyalty_award_order(BIGINT) TO service_role;
GRANT EXECUTE ON FUNCTION public.loyalty_order_event() TO service_role;
GRANT EXECUTE ON FUNCTION public.loyalty_expire_points(BIGINT) TO service_role;
GRANT EXECUTE ON FUNCTION public.loyalty_wallet(BIGINT) TO service_role;
GRANT EXECUTE ON FUNCTION public.loyalty_redeem(BIGINT, BIGINT, BIGINT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.place_order_with_voucher(BIGINT, JSONB, TEXT, TEXT, TEXT, TEXT, BOOLEAN, BIGINT) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_save_loyalty_configuration(BIGINT, JSONB) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_adjust_loyalty_points(BIGINT, BIGINT, INTEGER, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_refund_order(BIGINT, BIGINT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_loyalty_analytics(BIGINT) TO service_role;
GRANT EXECUTE ON FUNCTION public.loyalty_protect_redeemed_variant() TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.loyalty_configuration, public.loyalty_rules,
  public.loyalty_campaigns, public.loyalty_ledger, public.loyalty_referrals,
  public.loyalty_rewards, public.loyalty_vouchers, public.loyalty_notifications TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.loyalty_rules_id_seq, public.loyalty_campaigns_id_seq,
  public.loyalty_ledger_id_seq, public.loyalty_referrals_id_seq, public.loyalty_rewards_id_seq,
  public.loyalty_vouchers_id_seq, public.loyalty_notifications_id_seq TO service_role;
