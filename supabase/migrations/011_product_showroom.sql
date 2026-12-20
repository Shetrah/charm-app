-- Additive showroom content; no prices or inventory are overridden here.
CREATE TABLE public.product_showrooms (
 product_id BIGINT PRIMARY KEY REFERENCES public.products(id) ON DELETE CASCADE,
 published BOOLEAN NOT NULL DEFAULT false,
 content JSONB NOT NULL DEFAULT '{}',
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.product_showrooms ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.product_showrooms FROM anon, authenticated;
GRANT ALL ON public.product_showrooms TO service_role;
