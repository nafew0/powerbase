-- For the mobile app (docs/MOBILE_PLAN.md §6, B4 and B5). Only adds things.

-- 1. When a person accepted the terms, and which version. Google Play requires
-- acceptance before anyone can post. The web can call the same function.
ALTER TABLE public.profiles
    ADD COLUMN terms_accepted_at timestamptz,
    ADD COLUMN terms_version text CHECK (length(terms_version) BETWEEN 1 AND 40);

-- Applicants cannot edit their profile, so acceptance goes through a function.
CREATE FUNCTION public.accept_terms(p_version text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    IF NOT onboarding_allowed() THEN RAISE EXCEPTION 'Sign in to continue'; END IF;
    IF p_version IS NULL OR length(btrim(p_version)) NOT BETWEEN 1 AND 40 THEN
        RAISE EXCEPTION 'Unknown terms version';
    END IF;
    UPDATE profiles SET terms_accepted_at = now(), terms_version = btrim(p_version) WHERE id = auth.uid();
END $$;
REVOKE ALL ON FUNCTION public.accept_terms(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.accept_terms(text) TO authenticated;

-- 2. The oldest app version that still works. Readable before sign-in, like
-- the other site settings. Raise it only when an old version would break.
INSERT INTO public.site_settings (key, value) VALUES
    ('mobile_min_version_ios', '0.0.0'),
    ('mobile_min_version_android', '0.0.0')
ON CONFLICT (key) DO NOTHING;
