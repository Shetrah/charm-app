-- Unfinished editor content is separate from published customer content.
CREATE TABLE public.showroom_editor_drafts (
 product_id BIGINT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
 admin_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
 content JSONB NOT NULL DEFAULT '{}',
 editor_tab TEXT NOT NULL DEFAULT 'education',
 language TEXT NOT NULL DEFAULT 'en' CHECK(language IN ('en','sw','zh')),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 PRIMARY KEY(product_id,admin_id)
);
ALTER TABLE public.showroom_editor_drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.showroom_editor_drafts FROM anon,authenticated;
GRANT ALL ON public.showroom_editor_drafts TO service_role;
