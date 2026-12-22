-- Accepting the terms and the app's minimum version. Rolls back.
BEGIN;
DO $$
DECLARE a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); seen text;
BEGIN
    INSERT INTO auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    SELECT id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', id || '@example.test', now(), '{}', '{}', now(), now()
    FROM unnest(ARRAY[a, b]) AS t(id);

    -- 1. An applicant who is still pending can accept
    PERFORM set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated', 'aal', 'aal1')::text, true);
    SET LOCAL ROLE authenticated;
    PERFORM accept_terms('2026-12');
    RESET ROLE;
    SELECT terms_version INTO seen FROM profiles WHERE id = a AND terms_accepted_at IS NOT NULL;
    ASSERT seen = '2026-12', 'pending applicant can accept the terms';

    -- 2. Nobody else's row changes
    ASSERT (SELECT terms_accepted_at IS NULL FROM profiles WHERE id = b), 'only your own acceptance is recorded';

    -- 3. An empty version is refused
    SET LOCAL ROLE authenticated;
    BEGIN PERFORM accept_terms('  '); ASSERT false, 'an empty version must fail';
    EXCEPTION WHEN raise_exception THEN NULL; END;
    RESET ROLE;

    -- 4. Signed-out visitors cannot accept, but can read the minimum version
    PERFORM set_config('request.jwt.claims', '{"role":"anon"}', true);
    SET LOCAL ROLE anon;
    BEGIN PERFORM accept_terms('2026-12'); ASSERT false, 'signed-out visitors cannot accept';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    ASSERT (SELECT count(*) = 2 FROM site_settings WHERE key LIKE 'mobile_min_version_%'), 'minimum versions are public';
    RESET ROLE;
    RAISE NOTICE 'mobile_terms: 5 checks passed';
END $$;
ROLLBACK;
