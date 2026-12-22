-- P5 points engine, part 4: "points look wrong" reports and what admins can do.
-- Every admin function checks the caller itself; the screens are not the guard.

CREATE TABLE public.point_reports (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    message text NOT NULL CHECK (char_length(btrim(message)) BETWEEN 10 AND 1000),
    answer text CHECK (char_length(btrim(answer)) BETWEEN 3 AND 1000),
    answered_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    answered_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK ((answer IS NULL) = (answered_at IS NULL))
);
CREATE INDEX point_reports_open ON public.point_reports(created_at) WHERE answered_at IS NULL;
CREATE INDEX point_reports_member ON public.point_reports(user_id);
-- Who changed a member's points or streak, and why.
CREATE TABLE public.points_admin_log (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    admin_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    action text NOT NULL CHECK (action IN ('adjustment','streak_restore')),
    detail text NOT NULL,
    reason text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX points_admin_log_member ON public.points_admin_log(user_id, created_at DESC);
ALTER TABLE public.point_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.points_admin_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.point_reports, public.points_admin_log FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.point_reports, public.points_admin_log TO authenticated;
GRANT ALL ON public.point_reports, public.points_admin_log TO service_role;
CREATE POLICY "Require active MFA-valid session" ON public.point_reports AS RESTRICTIVE FOR ALL TO authenticated
    USING (public.is_session_allowed()) WITH CHECK (public.is_session_allowed());
CREATE POLICY "Members read their own reports" ON public.point_reports FOR SELECT TO authenticated
    USING (user_id = auth.uid() OR public.is_platform_admin(auth.uid()));
CREATE POLICY "Require active MFA-valid session" ON public.points_admin_log AS RESTRICTIVE FOR ALL TO authenticated
    USING (public.is_session_allowed()) WITH CHECK (public.is_session_allowed());
CREATE POLICY "Admins read the log" ON public.points_admin_log FOR SELECT TO authenticated
    USING (public.is_platform_admin(auth.uid()));

CREATE FUNCTION public.require_points_admin() RETURNS void
LANGUAGE plpgsql STABLE SET search_path = public, pg_temp AS $$
BEGIN
    IF auth.uid() IS NULL OR NOT is_platform_admin(auth.uid()) THEN
        RAISE EXCEPTION 'Admin required' USING ERRCODE = '42501';
    END IF;
END $$;
CREATE FUNCTION public.clean_reason(p_reason text) RETURNS text
LANGUAGE plpgsql IMMUTABLE SET search_path = public, pg_temp AS $$
BEGIN
    IF p_reason IS NULL OR char_length(btrim(p_reason)) NOT BETWEEN 3 AND 200 THEN
        RAISE EXCEPTION 'Give a reason of 3 to 200 characters';
    END IF;
    RETURN btrim(p_reason);
END $$;

-- Members ------------------------------------------------------------------------------
CREATE FUNCTION public.report_points(p_message text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE result uuid;
BEGIN
    IF auth.uid() IS NULL OR NOT is_session_allowed() THEN RAISE EXCEPTION 'Sign in to continue' USING ERRCODE = '42501'; END IF;
    IF p_message IS NULL OR char_length(btrim(p_message)) NOT BETWEEN 10 AND 1000 THEN
        RAISE EXCEPTION 'Tell us what looks wrong in 10 to 1,000 characters';
    END IF;
    PERFORM lock_member_points(auth.uid());
    IF (SELECT count(*) FROM point_reports WHERE user_id = auth.uid() AND answered_at IS NULL) >= 3 THEN
        RAISE EXCEPTION 'You already have three open reports. An admin will answer them first.';
    END IF;
    INSERT INTO point_reports (user_id, message) VALUES (auth.uid(), btrim(p_message)) RETURNING id INTO result;
    RETURN result;
END $$;

-- Admins ---------------------------------------------------------------------------------
CREATE FUNCTION public.admin_answer_points_report(p_report uuid, p_answer text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE member uuid;
BEGIN
    PERFORM require_points_admin();
    IF p_answer IS NULL OR char_length(btrim(p_answer)) NOT BETWEEN 3 AND 1000 THEN RAISE EXCEPTION 'Write an answer of 3 to 1,000 characters'; END IF;
    UPDATE point_reports SET answer = btrim(p_answer), answered_by = auth.uid(), answered_at = now()
    WHERE id = p_report AND answered_at IS NULL RETURNING user_id INTO member;
    IF member IS NULL THEN RAISE EXCEPTION 'This report is already answered'; END IF;
    INSERT INTO notifications (user_id, type, title, message, link)
    VALUES (member, 'points_report', 'An answer about your points', btrim(p_answer), '/me');
END $$;

CREATE FUNCTION public.admin_adjust_points(p_user uuid, p_points integer, p_reason text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE why text := clean_reason(p_reason); result uuid;
BEGIN
    PERFORM require_points_admin();
    IF p_points IS NULL OR p_points = 0 OR abs(p_points) > 1000 THEN RAISE EXCEPTION 'Enter a number between -1,000 and 1,000, not 0'; END IF;
    IF NOT EXISTS (SELECT FROM profiles WHERE id = p_user) THEN RAISE EXCEPTION 'Member not found'; END IF;
    PERFORM lock_member_points(p_user);
    INSERT INTO point_activities (user_id, action_type, points, description)
    VALUES (p_user, 'manual_adjustment', p_points, why) RETURNING id INTO result;
    INSERT INTO points_admin_log (user_id, admin_id, action, detail, reason)
    VALUES (p_user, auth.uid(), 'adjustment', to_char(p_points, 'FMSG9999') || ' points', why);
    RETURN result;
END $$;

-- Excuses the most recent missed days, at most 7 in a row, so the streak runs on
-- from where it broke. The excused days do not count as posting days, and past
-- posts are not paid again: an admin can add missing bonus points by hand.
CREATE FUNCTION public.admin_restore_streak(p_user uuid, p_reason text) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE why text := clean_reason(p_reason); today date := et_day(now()); later date := et_day(now()); d date; gap_from date; gap_to date; result integer;
BEGIN
    PERFORM require_points_admin();
    PERFORM lock_member_points(p_user);
    FOR d IN SELECT DISTINCT et_day(a.created_at) FROM point_activities a
        WHERE a.user_id = p_user AND a.action_type = 'post_created' AND is_live_activity(a.id)
          AND a.created_at < et_midnight(today) ORDER BY 1 DESC
    LOOP
        IF NOT streak_gap_covered(p_user, d, later) THEN gap_from := d + 1; gap_to := later - 1; EXIT; END IF;
        later := d;
    END LOOP;
    IF gap_from IS NULL THEN RAISE EXCEPTION 'This member has no broken streak to restore'; END IF;
    IF gap_to - gap_from >= 7 THEN RAISE EXCEPTION 'The last break is longer than 7 days'; END IF;
    INSERT INTO streak_restores (user_id, day) SELECT p_user, g::date FROM generate_series(gap_from, gap_to, interval '1 day') g ON CONFLICT DO NOTHING;
    result := refresh_member_streak(p_user, today);
    INSERT INTO points_admin_log (user_id, admin_id, action, detail, reason)
    VALUES (p_user, auth.uid(), 'streak_restore',
        CASE WHEN gap_from = gap_to THEN to_char(gap_from, 'FMMon FMDD') ELSE to_char(gap_from, 'FMMon FMDD') || ' to ' || to_char(gap_to, 'FMMon FMDD') END
        || ' excused, streak is now ' || result, why);
    RETURN result;
END $$;

CREATE FUNCTION public.admin_member_points(p_user uuid)
RETURNS TABLE(total integer, this_week integer, current_streak integer, longest_streak integer, last_post_day date)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    PERFORM require_points_admin();
    RETURN QUERY SELECT member_points(p_user),
        COALESCE((SELECT sum(a.points) FROM point_activities a WHERE a.user_id = p_user AND et_week(a.created_at) = et_week(now())), 0)::integer,
        COALESCE(s.current_streak, 0), COALESCE(s.longest_streak, 0), s.last_post_day
    FROM (SELECT 1) one LEFT JOIN member_streaks s ON s.user_id = p_user;
END $$;

-- kept: no action. contacted: the note goes to the member as a notice.
-- removed: the admin's own decision, through Roost's ban (it can be undone in Users).
CREATE FUNCTION public.admin_week_one_action(p_user uuid, p_action text, p_note text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    PERFORM require_points_admin();
    IF p_note IS NULL OR char_length(btrim(p_note)) NOT BETWEEN 3 AND 500 THEN RAISE EXCEPTION 'Write a note of 3 to 500 characters'; END IF;
    IF NOT EXISTS (SELECT FROM week_one_checks WHERE user_id = p_user) THEN RAISE EXCEPTION 'This member has no week-one check'; END IF;
    INSERT INTO week_one_actions (user_id, action, note, admin_id) VALUES (p_user, p_action, btrim(p_note), auth.uid());
    UPDATE week_one_checks SET needs_review = false WHERE user_id = p_user;
    IF p_action = 'contacted' THEN
        INSERT INTO notifications (user_id, type, title, message, link) VALUES (p_user, 'week_one', 'A note about your first weeks', btrim(p_note), '/me');
    ELSIF p_action = 'removed' THEN
        PERFORM ban_user(p_user, auth.uid(), btrim(p_note), NULL);
    END IF;
END $$;

-- The welcome post of a league: pinned, one per league. Members who already
-- commented on it get their checklist step.
CREATE FUNCTION public.set_welcome_post(p_post uuid, p_on boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE league uuid; writer uuid; member uuid;
BEGIN
    PERFORM require_points_admin();
    SELECT p.group_id, p.author_id INTO league, writer FROM posts p JOIN groups g ON g.id = p.group_id WHERE p.id = p_post AND g.kind = 'league';
    IF league IS NULL THEN RAISE EXCEPTION 'Choose a post in a league'; END IF;
    UPDATE posts SET is_welcome = false WHERE group_id = league AND is_welcome AND (id <> p_post OR NOT p_on);
    IF NOT p_on THEN RETURN; END IF;
    UPDATE posts SET is_welcome = true, is_pinned = true WHERE id = p_post;
    FOR member IN SELECT DISTINCT c.author_id FROM comments c WHERE c.post_id = p_post AND c.author_id <> writer
        AND char_length(visible_text(c.content)) >= 20 ORDER BY 1 LOOP
        PERFORM complete_checklist_step(member, 'welcome_post_comment');
    END LOOP;
END $$;

-- Roost's entry point stays for admins, as a manual adjustment only. It used to
-- accept any action from inside a trigger.
CREATE OR REPLACE FUNCTION public.award_points(p_user_id uuid, p_action_type point_action_type, p_points integer,
    p_group_id uuid DEFAULT NULL, p_description text DEFAULT NULL, p_reference_id uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    PERFORM require_points_admin();
    IF p_action_type <> 'manual_adjustment' THEN RAISE EXCEPTION 'Only manual adjustments can be added by hand'; END IF;
    RETURN admin_adjust_points(p_user_id, p_points, p_description);
END $$;

REVOKE ALL ON FUNCTION public.require_points_admin(), public.clean_reason(text), public.report_points(text),
    public.admin_answer_points_report(uuid, text), public.admin_adjust_points(uuid, integer, text), public.admin_restore_streak(uuid, text),
    public.admin_member_points(uuid), public.admin_week_one_action(uuid, text, text), public.set_welcome_post(uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.report_points(text), public.admin_answer_points_report(uuid, text), public.admin_adjust_points(uuid, integer, text),
    public.admin_restore_streak(uuid, text), public.admin_member_points(uuid), public.admin_week_one_action(uuid, text, text),
    public.set_welcome_post(uuid, boolean) TO authenticated;
