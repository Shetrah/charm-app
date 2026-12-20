-- Product-level commission rules and an immutable earnings ledger for pickup points.
-- Entries snapshot the rule at the time of sale so later rule edits do not alter history.

CREATE TABLE IF NOT EXISTS public.pickup_point_commission_rules (
  id BIGSERIAL PRIMARY KEY,
  pickup_point_id BIGINT NOT NULL REFERENCES public.pickup_points(id) ON DELETE CASCADE,
  product_id BIGINT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  rate_type TEXT NOT NULL DEFAULT 'percentage' CHECK (rate_type IN ('percentage','fixed_per_unit')),
  rate_value NUMERIC(12,2) NOT NULL CHECK (rate_value >= 0),
  active BOOLEAN NOT NULL DEFAULT true,
  created_by BIGINT REFERENCES public.users(id),
  updated_by BIGINT REFERENCES public.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(pickup_point_id, product_id)
);

CREATE TABLE IF NOT EXISTS public.pickup_point_commission_settlements (
  id BIGSERIAL PRIMARY KEY,
  pickup_point_id BIGINT NOT NULL REFERENCES public.pickup_points(id) ON DELETE CASCADE,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  amount_kes NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (amount_kes >= 0),
  status TEXT NOT NULL DEFAULT 'settled' CHECK (status IN ('settled','reversed')),
  settled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  settled_by BIGINT REFERENCES public.users(id),
  payment_reference TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  UNIQUE(pickup_point_id, period_start)
);

CREATE TABLE IF NOT EXISTS public.pickup_point_commission_entries (
  id BIGSERIAL PRIMARY KEY,
  pickup_point_id BIGINT NOT NULL REFERENCES public.pickup_points(id) ON DELETE CASCADE,
  order_id BIGINT NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  order_item_id BIGINT NOT NULL REFERENCES public.order_items(id) ON DELETE RESTRICT,
  product_id BIGINT NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  variant_id BIGINT REFERENCES public.variants(id) ON DELETE SET NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  sales_amount_kes NUMERIC(14,2) NOT NULL CHECK (sales_amount_kes >= 0),
  rate_type TEXT NOT NULL CHECK (rate_type IN ('percentage','fixed_per_unit')),
  rate_value NUMERIC(12,2) NOT NULL CHECK (rate_value >= 0),
  commission_amount_kes NUMERIC(14,2) NOT NULL CHECK (commission_amount_kes >= 0),
  period_start DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'accrued' CHECK (status IN ('accrued','settled','voided')),
  settlement_id BIGINT REFERENCES public.pickup_point_commission_settlements(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(order_id, order_item_id)
);

CREATE INDEX IF NOT EXISTS pickup_commission_entry_point_status_idx
  ON public.pickup_point_commission_entries(pickup_point_id, status, period_start);
CREATE INDEX IF NOT EXISTS pickup_commission_entry_order_idx
  ON public.pickup_point_commission_entries(order_id);

ALTER TABLE public.pickup_point_commission_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pickup_point_commission_settlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pickup_point_commission_entries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pickup_point_commission_rules, public.pickup_point_commission_settlements, public.pickup_point_commission_entries FROM anon, authenticated;
GRANT ALL ON public.pickup_point_commission_rules, public.pickup_point_commission_settlements, public.pickup_point_commission_entries TO service_role;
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
    SELECT * INTO rule
    FROM public.pickup_point_commission_rules
    WHERE pickup_point_id = NEW.pickup_location_id
      AND product_id = item.product_id
      AND active = true;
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

CREATE OR REPLACE FUNCTION public.settle_due_pickup_commissions(p_settled_by BIGINT DEFAULT NULL)
RETURNS TABLE(settlement_id BIGINT, pickup_point_id BIGINT, period_start DATE, amount_kes NUMERIC)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  current_monday DATE := date_trunc('week', CURRENT_DATE)::date;
  grouped RECORD;
  sid BIGINT;
BEGIN
  FOR grouped IN
    SELECT pickup_point_id, period_start, round(sum(commission_amount_kes), 2) AS amount_kes
    FROM public.pickup_point_commission_entries
    WHERE status = 'accrued' AND period_start < current_monday
    GROUP BY pickup_point_id, period_start
    ORDER BY period_start, pickup_point_id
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

REVOKE ALL ON FUNCTION public.accrue_pickup_point_commission_for_order() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.settle_due_pickup_commissions(BIGINT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.accrue_pickup_point_commission_for_order() TO service_role;
GRANT EXECUTE ON FUNCTION public.settle_due_pickup_commissions(BIGINT) TO service_role;
