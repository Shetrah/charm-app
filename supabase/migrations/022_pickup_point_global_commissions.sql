-- Global commission rules apply to every pickup point. A global rule takes
-- precedence over legacy station-specific rules so new stations inherit it
-- immediately without an additional configuration step.

CREATE TABLE IF NOT EXISTS public.pickup_point_global_commission_rules (
  id BIGSERIAL PRIMARY KEY,
  product_id BIGINT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  rate_type TEXT NOT NULL DEFAULT 'percentage' CHECK (rate_type IN ('percentage','fixed_per_unit')),
  rate_value NUMERIC(12,2) NOT NULL CHECK (rate_value >= 0),
  active BOOLEAN NOT NULL DEFAULT true,
  created_by BIGINT REFERENCES public.users(id),
  updated_by BIGINT REFERENCES public.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(product_id)
);

ALTER TABLE public.pickup_point_global_commission_rules ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pickup_point_global_commission_rules FROM anon, authenticated;
GRANT ALL ON public.pickup_point_global_commission_rules TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

CREATE OR REPLACE FUNCTION public.accrue_pickup_point_commission_for_order()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  item RECORD;
  rule RECORD;
  period DATE;
  sales NUMERIC(14,2);
  commission NUMERIC(14,2);
BEGIN
  IF NEW.payment_status = 'refunded' THEN
    UPDATE public.pickup_point_commission_entries
    SET status = 'voided'
    WHERE order_id = NEW.id AND status = 'accrued';
    RETURN NEW;
  END IF;

  IF NEW.fulfillment_type <> 'pickup'
     OR NEW.pickup_location_id IS NULL
     OR NEW.payment_status NOT IN ('paid','free')
     OR NEW.status IN ('cancelled','refunded') THEN
    RETURN NEW;
  END IF;

  period := date_trunc('week', COALESCE(NEW.confirmed_at, NEW.created_at))::date;
  FOR item IN
    SELECT id, product_id, variant_id, qty, unit_price_kes, is_free
    FROM public.order_items
    WHERE order_id = NEW.id AND COALESCE(is_free, 0) = 0
  LOOP
    -- Global rules are the default for every station. Keep the previous
    -- station-specific table as a fallback for backwards compatibility.
    SELECT * INTO rule
    FROM public.pickup_point_global_commission_rules
    WHERE product_id = item.product_id;
    IF FOUND AND rule.active = false THEN
      CONTINUE;
    ELSIF NOT FOUND THEN
      SELECT * INTO rule
      FROM public.pickup_point_commission_rules
      WHERE pickup_point_id = NEW.pickup_location_id
        AND product_id = item.product_id
        AND active = true;
    END IF;
    IF NOT FOUND THEN CONTINUE; END IF;

    sales := item.qty * item.unit_price_kes;
    commission := CASE
      WHEN rule.rate_type = 'percentage' THEN round(sales * rule.rate_value / 100, 2)
      ELSE round(item.qty * rule.rate_value, 2)
    END;

    INSERT INTO public.pickup_point_commission_entries(
      pickup_point_id, order_id, order_item_id, product_id, variant_id,
      quantity, sales_amount_kes, rate_type, rate_value, commission_amount_kes,
      period_start
    ) VALUES (
      NEW.pickup_location_id, NEW.id, item.id, item.product_id, item.variant_id,
      item.qty, sales, rule.rate_type, rule.rate_value, commission, period
    ) ON CONFLICT(order_id, order_item_id) DO NOTHING;
  END LOOP;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS pickup_point_commission_order_trigger ON public.orders;
CREATE TRIGGER pickup_point_commission_order_trigger
AFTER INSERT OR UPDATE OF pickup_location_id, payment_status, status, confirmed_at
ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.accrue_pickup_point_commission_for_order();

CREATE OR REPLACE FUNCTION public.settle_pickup_point_commissions(
  p_pickup_point_id BIGINT,
  p_settled_by BIGINT DEFAULT NULL
)
RETURNS TABLE(settlement_id BIGINT, pickup_point_id BIGINT, period_start DATE, amount_kes NUMERIC)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  current_monday DATE := date_trunc('week', CURRENT_DATE)::date;
  grouped RECORD;
  sid BIGINT;
BEGIN
  FOR grouped IN
    SELECT e.pickup_point_id, e.period_start, round(sum(e.commission_amount_kes), 2) AS amount_kes
    FROM public.pickup_point_commission_entries e
    WHERE e.pickup_point_id = p_pickup_point_id
      AND e.status = 'accrued' AND e.period_start < current_monday
    GROUP BY e.pickup_point_id, e.period_start
    ORDER BY e.period_start
  LOOP
    INSERT INTO public.pickup_point_commission_settlements(
      pickup_point_id, period_start, period_end, amount_kes, settled_by
    ) VALUES (
      grouped.pickup_point_id, grouped.period_start, grouped.period_start + 6,
      grouped.amount_kes, p_settled_by
    ) ON CONFLICT(pickup_point_id, period_start) DO UPDATE SET
      amount_kes = EXCLUDED.amount_kes,
      settled_by = COALESCE(EXCLUDED.settled_by, pickup_point_commission_settlements.settled_by),
      settled_at = now()
    RETURNING id INTO sid;

    UPDATE public.pickup_point_commission_entries
    SET status = 'settled', settlement_id = sid
    WHERE pickup_point_id = grouped.pickup_point_id
      AND period_start = grouped.period_start
      AND status = 'accrued';

    settlement_id := sid;
    pickup_point_id := grouped.pickup_point_id;
    period_start := grouped.period_start;
    amount_kes := grouped.amount_kes;
    RETURN NEXT;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.settle_pickup_point_commissions(BIGINT,BIGINT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.settle_pickup_point_commissions(BIGINT,BIGINT) TO service_role;
