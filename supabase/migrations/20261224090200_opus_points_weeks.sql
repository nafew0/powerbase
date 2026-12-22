-- P5 points engine, part 3: leaderboards, the weekly close, week one, schedules.
--
-- Who competes: approved members with no platform role who are not banned.
-- Admins and moderators earn points but run the community, so they are left off
-- the boards and the weekly badges. Trade badge holders are members and compete.
--
-- Ties: equal points are ordered by who reached their total first (the time of
-- the last point row), then by member id, so there is exactly one Gold a week.
--
-- Every row counts in the week it was written: a reversal or an adjustment made
-- on Tuesday changes this week, never a week that is already closed.

-- 1. Boards ------------------------------------------------------------------------
-- Internal view (no client can read it): one ranked row per week and member.
CREATE VIEW public.week_boards AS
SELECT t.week_start, t.user_id, t.points::integer AS points,
    (row_number() OVER (PARTITION BY t.week_start ORDER BY t.points DESC, t.reached_at, t.user_id))::integer AS rank
FROM (SELECT et_week(created_at) AS week_start, user_id, sum(points) AS points, max(created_at) AS reached_at
      FROM public.point_activities GROUP BY 1, 2 HAVING sum(points) > 0) t
JOIN public.profiles p ON p.id = t.user_id
WHERE p.member_status = 'approved' AND COALESCE(p.role::text, 'user') = 'user'
  AND NOT (COALESCE(p.is_banned, false) AND (p.ban_expires_at IS NULL OR p.ban_expires_at > now()));

-- These two run as their owner on purpose: members may not read each other's point
-- rows, only the name, picture, total and rank shown here.
CREATE VIEW public.leaderboard_weekly AS
SELECT b.user_id, p.display_name, p.avatar_url, b.points, b.rank, b.week_start
FROM public.week_boards b JOIN public.profiles p ON p.id = b.user_id
WHERE b.week_start = et_week(now()) AND (SELECT is_session_allowed());

CREATE VIEW public.leaderboard_all_time AS
SELECT t.user_id, p.display_name, p.avatar_url, t.points::integer AS points,
    (row_number() OVER (ORDER BY t.points DESC, t.reached_at, t.user_id))::integer AS rank
FROM (SELECT user_id, sum(points) AS points, max(created_at) AS reached_at
      FROM public.point_activities GROUP BY 1 HAVING sum(points) > 0) t
JOIN public.profiles p ON p.id = t.user_id
WHERE p.member_status = 'approved' AND COALESCE(p.role::text, 'user') = 'user'
  AND NOT (COALESCE(p.is_banned, false) AND (p.ban_expires_at IS NULL OR p.ban_expires_at > now()))
  AND (SELECT is_session_allowed());

REVOKE ALL ON public.week_boards, public.leaderboard_weekly, public.leaderboard_all_time FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.leaderboard_weekly, public.leaderboard_all_time TO authenticated, service_role;
GRANT SELECT ON public.week_boards TO service_role;

-- 2. Closing a week ------------------------------------------------------------------
CREATE TABLE public.closed_weeks (
    week_start date PRIMARY KEY CHECK (extract(isodow FROM week_start) = 1),
    closed_at timestamptz NOT NULL DEFAULT now()
);
-- The final standings, kept as they were when the week closed.
CREATE TABLE public.weekly_standings (
    week_start date NOT NULL REFERENCES public.closed_weeks(week_start) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    points integer NOT NULL,
    rank integer NOT NULL,
    badge text CHECK (badge IN ('gold','silver','bronze')),
    PRIMARY KEY (week_start, user_id),
    UNIQUE (week_start, rank)
);
ALTER TABLE public.closed_weeks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_standings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.closed_weeks, public.weekly_standings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.closed_weeks, public.weekly_standings TO authenticated;
GRANT ALL ON public.closed_weeks, public.weekly_standings TO service_role;
CREATE POLICY "Require active MFA-valid session" ON public.closed_weeks AS RESTRICTIVE FOR ALL TO authenticated
    USING (public.is_session_allowed()) WITH CHECK (public.is_session_allowed());
CREATE POLICY "Members read closed weeks" ON public.closed_weeks FOR SELECT TO authenticated USING (true);
CREATE POLICY "Require active MFA-valid session" ON public.weekly_standings AS RESTRICTIVE FOR ALL TO authenticated
    USING (public.is_session_allowed()) WITH CHECK (public.is_session_allowed());
CREATE POLICY "Members read their own standings" ON public.weekly_standings FOR SELECT TO authenticated
    USING (user_id = auth.uid() OR public.is_platform_admin(auth.uid()));

-- Closes one finished week. Returns false when it was closed before or is not over.
CREATE FUNCTION public.close_week(p_week date, p_now timestamptz DEFAULT now()) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE s weekly_standings;
BEGIN
    IF p_week <> date_trunc('week', p_week)::date THEN RAISE EXCEPTION 'A week starts on a Monday'; END IF;
    IF p_now < et_midnight(p_week + 7) THEN RETURN false; END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended('close_week', 0));
    INSERT INTO closed_weeks (week_start) VALUES (p_week) ON CONFLICT DO NOTHING;
    IF NOT FOUND THEN RETURN false; END IF;
    INSERT INTO weekly_standings (week_start, user_id, points, rank, badge)
    SELECT week_start, user_id, points, rank,
        CASE WHEN rank = 1 THEN 'gold' WHEN rank <= 5 THEN 'silver' WHEN points >= 50 THEN 'bronze' END
    FROM week_boards WHERE week_start = p_week;
    FOR s IN SELECT * FROM weekly_standings WHERE week_start = p_week AND badge IS NOT NULL ORDER BY rank LOOP
        PERFORM award_achievement(s.user_id, 'weekly_' || s.badge, p_week, jsonb_build_object('rank', s.rank, 'points', s.points));
    END LOOP;
    RETURN true;
END $$;
-- The scheduled job: every finished week that is still open, oldest first, so a
-- Monday the database was down is caught up the next day.
CREATE FUNCTION public.close_finished_weeks(p_now timestamptz DEFAULT now()) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE w date; closed integer := 0;
BEGIN
    FOR w IN SELECT DISTINCT et_week(created_at) FROM point_activities a
        WHERE et_week(created_at) < et_week(p_now) AND NOT EXISTS (SELECT FROM closed_weeks c WHERE c.week_start = et_week(a.created_at))
        ORDER BY 1 LOOP
        IF close_week(w, p_now) THEN closed := closed + 1; END IF;
    END LOOP;
    RETURN closed;
END $$;

-- For the Monday ceremony: the top five and the caller's own place. Without a
-- date it answers for the latest closed week. A week still running has no rows.
CREATE FUNCTION public.weekly_results(week_start date DEFAULT NULL)
RETURNS TABLE(week date, user_id uuid, display_name text, avatar_url text, points integer, rank integer, badge text, is_me boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT s.week_start, s.user_id, p.display_name, p.avatar_url, s.points, s.rank, s.badge, s.user_id = auth.uid()
    FROM weekly_standings s JOIN profiles p ON p.id = s.user_id
    WHERE auth.uid() IS NOT NULL AND is_session_allowed()
      AND s.week_start = COALESCE($1, (SELECT max(c.week_start) FROM closed_weeks c))
      AND (s.rank <= 5 OR s.user_id = auth.uid())
    ORDER BY s.rank
$$;

-- 3. Roost's leaderboard reads, with the same members and the same order ------------
CREATE OR REPLACE FUNCTION public.get_leaderboard_for_period(
    p_group_id uuid DEFAULT NULL, p_period_start timestamptz DEFAULT (now() - interval '30 days'), p_limit integer DEFAULT 100, p_offset integer DEFAULT 0
) RETURNS TABLE(user_id uuid, total_points bigint, activity_count bigint, "user" jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT pa.user_id, sum(pa.points)::bigint, count(*)::bigint,
        jsonb_build_object('id',p.id,'username',p.username,'display_name',p.display_name,'avatar_url',p.avatar_url,'location',p.location)
    FROM point_activities pa JOIN profiles p ON p.id = pa.user_id
    WHERE is_session_allowed()
      AND (p_group_id IS NULL OR auth.uid() IS NULL OR can_access_group(auth.uid(), p_group_id) OR is_platform_admin(auth.uid()))
      AND pa.created_at >= p_period_start AND (p_group_id IS NULL OR pa.group_id = p_group_id)
      AND p.member_status = 'approved' AND COALESCE(p.role::text, 'user') = 'user'
      AND NOT (COALESCE(p.is_banned, false) AND (p.ban_expires_at IS NULL OR p.ban_expires_at > now()))
    GROUP BY pa.user_id, p.id
    HAVING sum(pa.points) > 0
    ORDER BY 2 DESC, max(pa.created_at), pa.user_id
    LIMIT LEAST(GREATEST(p_limit, 1), 100) OFFSET GREATEST(p_offset, 0)
$$;
-- The totals are on the all-time board anyway, so any member's rank may be read.
-- p_period_start and p_period_end are Eastern Time days.
CREATE OR REPLACE FUNCTION public.get_user_rank(
    p_user_id uuid, p_group_id uuid DEFAULT NULL, p_period_start date DEFAULT '2000-01-01', p_period_end date DEFAULT '2099-12-31'
) RETURNS TABLE(rank bigint, points integer, total_users bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    WITH ranked AS (
        SELECT pa.user_id, sum(pa.points)::integer AS total,
            row_number() OVER (ORDER BY sum(pa.points) DESC, max(pa.created_at), pa.user_id) AS place
        FROM point_activities pa JOIN profiles p ON p.id = pa.user_id
        WHERE (p_group_id IS NULL OR pa.group_id = p_group_id)
          AND pa.created_at >= et_midnight(p_period_start) AND pa.created_at < et_midnight(p_period_end + 1)
          AND p.member_status = 'approved' AND COALESCE(p.role::text, 'user') = 'user'
          AND NOT (COALESCE(p.is_banned, false) AND (p.ban_expires_at IS NULL OR p.ban_expires_at > now()))
        GROUP BY pa.user_id HAVING sum(pa.points) > 0
    )
    SELECT r.place, r.total, (SELECT count(*) FROM ranked) FROM ranked r
    WHERE is_session_allowed() AND r.user_id = p_user_id
      AND (p_group_id IS NULL OR auth.uid() IS NULL OR can_access_group(auth.uid(), p_group_id) OR is_platform_admin(auth.uid()))
$$;

-- 4. Week one ---------------------------------------------------------------------------
-- One row per check. Day 7 counts the first 7 days, day 14 the first 14.
-- outcome: none = 0 or less, warning = 1-25, almost = 26-49, target = 50+.
CREATE TABLE public.week_one_checks (
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    check_day integer NOT NULL CHECK (check_day IN (7, 14)),
    points integer NOT NULL,
    outcome text NOT NULL CHECK (outcome IN ('none','warning','almost','target')),
    needs_review boolean NOT NULL,
    checked_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, check_day)
);
-- What an admin decided. Nothing removes a member automatically.
CREATE TABLE public.week_one_actions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    action text NOT NULL CHECK (action IN ('kept','contacted','removed')),
    note text NOT NULL CHECK (char_length(btrim(note)) BETWEEN 3 AND 500),
    admin_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX week_one_actions_member ON public.week_one_actions(user_id, created_at DESC);
CREATE INDEX week_one_checks_open ON public.week_one_checks(checked_at) WHERE needs_review;
ALTER TABLE public.week_one_checks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.week_one_actions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.week_one_checks, public.week_one_actions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.week_one_checks, public.week_one_actions TO authenticated;
GRANT ALL ON public.week_one_checks, public.week_one_actions TO service_role;
CREATE POLICY "Require active MFA-valid session" ON public.week_one_checks AS RESTRICTIVE FOR ALL TO authenticated
    USING (public.is_session_allowed()) WITH CHECK (public.is_session_allowed());
CREATE POLICY "Members read their own check" ON public.week_one_checks FOR SELECT TO authenticated
    USING (user_id = auth.uid() OR public.is_platform_admin(auth.uid()));
CREATE POLICY "Require active MFA-valid session" ON public.week_one_actions AS RESTRICTIVE FOR ALL TO authenticated
    USING (public.is_session_allowed()) WITH CHECK (public.is_session_allowed());
CREATE POLICY "Admins read decisions" ON public.week_one_actions FOR SELECT TO authenticated
    USING (public.is_platform_admin(auth.uid()));

-- The next two things to do, for the message: open checklist steps that earn
-- points first, then the other steps, then plain posting.
CREATE FUNCTION public.next_two_steps(p_user uuid) RETURNS text
LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
    SELECT string_agg(label, ' and ' ORDER BY n) FROM (
        SELECT label, n FROM (VALUES
            (1,'intro_post','introduce yourself in a post'),
            (2,'welcome_post_comment','comment on the welcome post'),
            (3,'three_comments','comment on posts by three members'),
            (4,'basic_listing','fill in your basic listing'),
            (5,'first_saved_contact','save your first contact'),
            (6,'read_rules','read the community rules'),
            (7,NULL,'write a post today'),
            (8,NULL,'comment on two posts')) AS s(n, key, label)
        WHERE key IS NULL OR NOT EXISTS (SELECT FROM checklist_progress c WHERE c.user_id = p_user AND c.step_key = s.key)
        ORDER BY n LIMIT 2) next
$$;

-- The hourly job. Invited members, admins, moderators and banned members are
-- exempt. Day 14 looks again at those who had 25 points or fewer.
CREATE FUNCTION public.run_week_one_checks(p_now timestamptz DEFAULT now()) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE d integer; m record; total integer; result text; done integer := 0; span text;
BEGIN
    PERFORM pg_advisory_xact_lock(hashtextextended('week_one_checks', 0));
    FOREACH d IN ARRAY ARRAY[7, 14] LOOP
        span := CASE d WHEN 7 THEN 'your first week' ELSE 'your first two weeks' END;
        FOR m IN SELECT p.id, p.approved_at + make_interval(days => d) AS deadline FROM profiles p
            WHERE p.member_status = 'approved' AND p.invited_at IS NULL AND COALESCE(p.role::text, 'user') = 'user'
              AND NOT COALESCE(p.is_banned, false) AND p.approved_at + make_interval(days => d) <= p_now
              AND NOT EXISTS (SELECT FROM week_one_checks c WHERE c.user_id = p.id AND c.check_day = d)
              AND (d = 7 OR EXISTS (SELECT FROM week_one_checks c WHERE c.user_id = p.id AND c.check_day = 7 AND c.outcome IN ('none','warning')))
            ORDER BY p.id
        LOOP
            SELECT COALESCE(sum(points), 0) INTO total FROM point_activities WHERE user_id = m.id AND created_at < m.deadline;
            result := CASE WHEN total <= 0 THEN 'none' WHEN total <= 25 THEN 'warning' WHEN total < 50 THEN 'almost' ELSE 'target' END;
            INSERT INTO week_one_checks (user_id, check_day, points, outcome, needs_review, checked_at)
            VALUES (m.id, d, total, result, result = 'none' OR (d = 14 AND result = 'warning'), p_now);
            INSERT INTO notifications (user_id, type, title, message, link) VALUES (m.id, 'week_one',
                CASE result WHEN 'target' THEN format('%s points in %s', total, span)
                    WHEN 'almost' THEN format('Almost there: %s points in %s', total, span)
                    ELSE format('%s points in %s', greatest(total, 0), span) END,
                CASE result WHEN 'target' THEN 'You reached the 50-point goal. Keep it going.'
                    WHEN 'almost' THEN format('%s more and you reach the 50-point goal. Next, %s.', 50 - total, next_two_steps(m.id))
                    ELSE format('The goal is 50. Two ways to move up: %s.', next_two_steps(m.id)) END,
                '/me');
            done := done + 1;
        END LOOP;
    END LOOP;
    RETURN done;
END $$;

REVOKE ALL ON FUNCTION public.close_week(date, timestamptz), public.close_finished_weeks(timestamptz), public.weekly_results(date),
    public.next_two_steps(uuid), public.run_week_one_checks(timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.weekly_results(date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.close_week(date, timestamptz), public.close_finished_weeks(timestamptz),
    public.weekly_results(date), public.run_week_one_checks(timestamptz) TO service_role;

-- 5. Schedules -----------------------------------------------------------------------------
-- pg_cron runs in UTC. Midnight in New York is 04:00 UTC in summer and 05:00 in
-- winter, so the midnight jobs run at both hours. The functions work out the
-- Eastern Time day themselves, so the run at the wrong hour does nothing.
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
SELECT cron.schedule('powerbase_expire_streaks', '1 4,5 * * *', 'SELECT public.expire_streaks()');
SELECT cron.schedule('powerbase_close_weeks', '2 4,5 * * *', 'SELECT public.close_finished_weeks()');
SELECT cron.schedule('powerbase_week_one', '7 * * * *', 'SELECT public.run_week_one_checks()');
