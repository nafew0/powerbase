-- P10, second part: two smaller holes from the security review.

-- 1. A league or classroom moderator could make themselves its admin, or take the
-- role from the admin. The admin of the group, or a PowerBase admin, gives roles.
CREATE FUNCTION private.is_group_owner(p_group uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT EXISTS (SELECT FROM group_members WHERE group_id = p_group AND user_id = auth.uid() AND role = 'admin')
$$;
REVOKE ALL ON FUNCTION private.is_group_owner(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_group_owner(uuid) TO authenticated;
CREATE FUNCTION private.guard_group_role() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
    -- Requests from members only, like the other guards. The server and the reviewed functions pass.
    IF current_user NOT IN ('authenticated', 'anon') OR is_platform_admin(auth.uid()) THEN RETURN NEW; END IF;
    IF (NEW.group_id, NEW.user_id) IS DISTINCT FROM (OLD.group_id, OLD.user_id) THEN RAISE EXCEPTION 'A membership stays with its member and group'; END IF;
    IF NEW.role IS DISTINCT FROM OLD.role AND NOT private.is_group_owner(OLD.group_id) THEN
        RAISE EXCEPTION 'Only an admin of this group gives roles' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.guard_group_role() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER guard_group_role BEFORE UPDATE ON public.group_members FOR EACH ROW EXECUTE FUNCTION private.guard_group_role();

-- The same for adding someone: only an admin adds a person who has a role at once.
CREATE POLICY "Only admins add people with a role" ON public.group_members AS RESTRICTIVE FOR INSERT TO authenticated
    WITH CHECK (role = 'member' OR (SELECT is_platform_admin(auth.uid())) OR private.is_group_owner(group_id));
-- And a moderator could remove the admin from the group.
CREATE POLICY "Only admins remove people with a role" ON public.group_members AS RESTRICTIVE FOR DELETE TO authenticated
    USING (user_id = (SELECT auth.uid()) OR role = 'member' OR (SELECT is_platform_admin(auth.uid())) OR private.is_group_owner(group_id));

-- 2. Moving the start of a board by an hour showed when someone earned points and how
-- many, manual corrections included. Boards now count whole weeks, which everyone may
-- see. Your own rank and an admin's question keep their exact dates.
DO $$
DECLARE body text; changed text;
BEGIN
    body := pg_get_functiondef('public.get_leaderboard_for_period(uuid,timestamptz,integer,integer)'::regprocedure);
    changed := replace(body, 'pa.created_at >= p_period_start',
        'pa.created_at >= CASE WHEN auth.uid() IS NULL OR is_platform_admin(auth.uid()) THEN p_period_start ELSE et_midnight(et_week(p_period_start)) END');
    IF changed = body THEN RAISE EXCEPTION 'get_leaderboard_for_period() has changed'; END IF;
    EXECUTE changed;
    body := pg_get_functiondef('public.get_user_rank(uuid,uuid,date,date)'::regprocedure);
    changed := replace(replace(body, 'et_midnight(p_period_start)',
        'et_midnight(CASE WHEN auth.uid() IS NULL OR p_user_id = auth.uid() OR is_platform_admin(auth.uid()) THEN p_period_start ELSE date_trunc(''week'', p_period_start)::date END)'),
        'et_midnight(p_period_end + 1)',
        'et_midnight(CASE WHEN auth.uid() IS NULL OR p_user_id = auth.uid() OR is_platform_admin(auth.uid()) THEN p_period_end + 1 ELSE date_trunc(''week'', p_period_end)::date + 7 END)');
    IF changed = body OR changed LIKE '%et_midnight(p_period_%' THEN RAISE EXCEPTION 'get_user_rank() has changed'; END IF;
    EXECUTE changed;
END $$;
