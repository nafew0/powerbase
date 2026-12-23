-- P10, third part: rules that asked the same question for every row.
-- "Is this session allowed", "is this an admin" and "who am I" have one answer per
-- query. Written as (SELECT ...), PostgreSQL works them out once. P8 did this for posts
-- and the session rule; this does it for every rule. Nobody sees or may do anything
-- more or less than before.

-- 1. The three questions, in every rule of the schema.
CREATE FUNCTION pg_temp.once(p_rule text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE asked text[] := ARRAY['is_platform_admin(auth.uid())', 'is_platform_moderator(auth.uid())', 'is_session_allowed()', 'onboarding_allowed()', 'is_applicant()', 'auth.uid()'];
    result text := p_rule; plain text; i integer;
BEGIN
    FOR i IN 1..cardinality(asked) LOOP
        plain := regexp_replace(asked[i], '([().])', '\\\1', 'g');
        -- What is already asked once, then the rest; the marks keep "auth.uid()" inside a longer question alone.
        result := regexp_replace(result, '\(\s*SELECT ' || plain || '( AS \w+)?\)', '<<' || i || '>>', 'g');
        result := regexp_replace(result, plain, '<<' || i || '>>', 'g');
    END LOOP;
    FOR i IN 1..cardinality(asked) LOOP result := replace(result, '<<' || i || '>>', '(SELECT ' || asked[i] || ')'); END LOOP;
    RETURN result;
END $$;
DO $$
DECLARE p record; reads text; writes text;
BEGIN
    FOR p IN SELECT schemaname, tablename, policyname, qual, with_check FROM pg_policies WHERE schemaname = 'public' LOOP
        reads := pg_temp.once(p.qual); writes := pg_temp.once(p.with_check);
        CONTINUE WHEN reads IS NOT DISTINCT FROM p.qual AND writes IS NOT DISTINCT FROM p.with_check;
        EXECUTE format('ALTER POLICY %I ON %I.%I', p.policyname, p.schemaname, p.tablename)
            || coalesce(' USING (' || reads || ')', '') || coalesce(' WITH CHECK (' || writes || ')', '');
    END LOOP;
END $$;

-- 2. Which groups a member may read is one list as well (private.readable_groups, P8).
DO $$
DECLARE p record; changed text; n integer := 0;
BEGIN
    FOR p IN SELECT tablename, policyname, qual FROM pg_policies WHERE schemaname = 'public' AND cmd = 'SELECT' AND permissive = 'PERMISSIVE'
        AND tablename IN ('events', 'group_assets', 'modules', 'recordings', 'markets') LOOP
        changed := regexp_replace(p.qual, 'can_access_group\(\( SELECT auth\.uid\(\) AS uid\), group_id\)', 'group_id = ANY ((SELECT private.readable_groups())::uuid[])');
        CONTINUE WHEN changed = p.qual;
        EXECUTE format('ALTER POLICY %I ON public.%I USING (%s)', p.policyname, p.tablename, changed);
        n := n + 1;
    END LOOP;
    IF n < 4 THEN RAISE EXCEPTION 'Only % of the group rules were found', n; END IF;
END $$;

-- 3. The member list of a group: your own rows, the groups you are in, and groups that
-- are not private. It asked up to three functions for every row.
CREATE FUNCTION private.member_list_groups() RETURNS uuid[]
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT coalesce(array_agg(g.id), '{}') FROM groups g
    WHERE is_session_allowed() AND (g.is_private = false OR EXISTS (SELECT FROM group_members m WHERE m.group_id = g.id AND m.user_id = auth.uid()))
$$;
REVOKE ALL ON FUNCTION private.member_list_groups() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.member_list_groups() TO authenticated;
ALTER POLICY "Group members viewable appropriately" ON public.group_members
    USING (user_id = (SELECT auth.uid()) OR group_id = ANY ((SELECT private.member_list_groups())::uuid[]));

-- 4. The two board functions of 20261229110000 asked about every point row.
DO $$
DECLARE body text; changed text;
BEGIN
    body := pg_get_functiondef('public.get_leaderboard_for_period(uuid,timestamptz,integer,integer)'::regprocedure);
    changed := regexp_replace(body, 'CASE WHEN auth\.uid\(\) IS NULL (.*?) END', '(SELECT CASE WHEN auth.uid() IS NULL \1 END)', 'g');
    IF changed = body THEN RAISE EXCEPTION 'get_leaderboard_for_period() has changed'; END IF;
    EXECUTE changed;
    body := pg_get_functiondef('public.get_user_rank(uuid,uuid,date,date)'::regprocedure);
    changed := regexp_replace(body, 'CASE WHEN auth\.uid\(\) IS NULL (.*?) END', '(SELECT CASE WHEN auth.uid() IS NULL \1 END)', 'g');
    IF changed = body THEN RAISE EXCEPTION 'get_user_rank() has changed'; END IF;
    EXECUTE changed;
END $$;
