CREATE TABLE public.distributor_recruitment (
 singleton BOOLEAN PRIMARY KEY DEFAULT true CHECK(singleton),
 title TEXT NOT NULL DEFAULT 'Become a Charm Distributor',
 content TEXT NOT NULL DEFAULT '',
 terms TEXT NOT NULL DEFAULT '',
 accepting BOOLEAN NOT NULL DEFAULT false,
 questions JSONB NOT NULL DEFAULT '[]'
);
INSERT INTO public.distributor_recruitment(singleton) VALUES(true);
CREATE TABLE public.distributor_applications (
 id BIGSERIAL PRIMARY KEY,
 user_id BIGINT NOT NULL UNIQUE REFERENCES public.users(id),
 answers JSONB NOT NULL DEFAULT '{}',
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','submitted','under_verification','information_requested','approved','rejected')),
 terms_snapshot TEXT NOT NULL DEFAULT '',
 applicant_message TEXT NOT NULL DEFAULT '',
 internal_notes TEXT NOT NULL DEFAULT '',
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE public.distributor_profiles (
 id BIGSERIAL PRIMARY KEY,
 user_id BIGINT NOT NULL UNIQUE REFERENCES public.users(id),
 application_id BIGINT NOT NULL UNIQUE REFERENCES public.distributor_applications(id),
 code TEXT NOT NULL UNIQUE,
 active BOOLEAN NOT NULL DEFAULT true,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.distributor_recruitment ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.distributor_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.distributor_profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.distributor_recruitment, public.distributor_applications, public.distributor_profiles FROM anon, authenticated;
GRANT ALL ON public.distributor_recruitment, public.distributor_applications, public.distributor_profiles TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.distributor_applications_id_seq, public.distributor_profiles_id_seq TO service_role;
CREATE FUNCTION public.review_distributor_application(p_id BIGINT,p_status TEXT,p_message TEXT,p_notes TEXT)
RETURNS VOID LANGUAGE plpgsql SET search_path=public AS $$
DECLARE a distributor_applications;
BEGIN
 SELECT * INTO a FROM distributor_applications WHERE id=p_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
 IF a.status='draft' OR a.status='approved' OR p_status NOT IN ('under_verification','information_requested','approved','rejected') THEN RAISE EXCEPTION 'invalid_transition'; END IF;
 UPDATE distributor_applications SET status=p_status,applicant_message=p_message,internal_notes=p_notes,updated_at=now() WHERE id=p_id;
 IF p_status='approved' THEN
 INSERT INTO distributor_profiles(user_id,application_id,code) VALUES(a.user_id,a.id,'CHARM-D-'||a.id) ON CONFLICT(user_id) DO NOTHING;
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.review_distributor_application(BIGINT,TEXT,TEXT,TEXT) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.review_distributor_application(BIGINT,TEXT,TEXT,TEXT) TO service_role;
