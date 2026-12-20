-- Verified purchase reviews; writes go through the authenticated server only.
CREATE TABLE public.product_reviews (
 id BIGSERIAL PRIMARY KEY,
 user_id BIGINT NOT NULL REFERENCES public.users(id),
 order_id BIGINT NOT NULL REFERENCES public.orders(id),
 product_id BIGINT NOT NULL REFERENCES public.products(id),
 rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
 body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
 media JSONB NOT NULL DEFAULT '[]',
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 UNIQUE(user_id, order_id, product_id)
);
ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;
CREATE INDEX product_reviews_product_idx ON public.product_reviews(product_id, created_at DESC);
CREATE VIEW public.product_purchase_popularity AS
 SELECT oi.product_id, sum(oi.qty)::integer AS purchase_count
 FROM public.order_items oi JOIN public.orders o ON o.id = oi.order_id
 WHERE o.status = 'delivered' AND o.payment_status IN ('paid', 'free')
 GROUP BY oi.product_id;
REVOKE ALL ON public.product_reviews, public.product_purchase_popularity FROM anon, authenticated;
GRANT ALL ON public.product_reviews TO service_role;
GRANT SELECT ON public.product_purchase_popularity TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.product_reviews_id_seq TO service_role;

INSERT INTO storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
VALUES ('review-media', 'review-media', true, 4194304, ARRAY['image/jpeg','image/png','image/webp','video/mp4'])
ON CONFLICT (id) DO NOTHING;
