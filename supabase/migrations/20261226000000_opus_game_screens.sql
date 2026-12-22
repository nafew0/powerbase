-- P6 game screens: rewards that wait for the member, one read for the game
-- numbers, the boards with yesterday's places, and a live "the board changed" ping.
-- docs/REWARD_CONTRACT.md §8 is the agreement.

-- 1. Rewards that have not been played yet ---------------------------------------
-- Every reward goes in here when it is earned and comes out when a screen takes it
-- (claim_rewards). Taking deletes the row, so a reward plays once: not in a second
-- tab, not on the phone as well, and not again after a reload. The history stays in
-- point_activities and achievements; this table only holds what still has to play.
CREATE TABLE public.reward_inbox (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    kind text NOT NULL CHECK (kind IN ('points','streak','achievement','step','milestone')),
    -- points: the action type. streak: 'streak'. achievement, step: their key. milestone: the title.
    key text NOT NULL,
    points integer NOT NULL DEFAULT 0,
    details jsonb NOT NULL DEFAULT '{}'::jsonb,
    -- The point row, so a deleted post takes its waiting reward with it.
    source_id uuid,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reward_inbox_member ON public.reward_inbox(user_id, created_at);
-- What a member has already been shown, for moments that are due once per day or week.
CREATE TABLE public.reward_state (
    user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
    streak_day date,
    ceremony_week date
);
ALTER TABLE public.reward_inbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.reward_inbox, public.reward_state FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.reward_inbox TO authenticated;
GRANT ALL ON public.reward_inbox, public.reward_state TO service_role;
CREATE POLICY "Require active MFA-valid session" ON public.reward_inbox AS RESTRICTIVE FOR ALL TO authenticated
    USING (public.is_session_allowed()) WITH CHECK (public.is_session_allowed());
CREATE POLICY "Members read their own" ON public.reward_inbox FOR SELECT TO authenticated USING (user_id = auth.uid());
-- Clients have no grant on reward_state; the policy is there so a later grant stays safe.
CREATE POLICY "Require active MFA-valid session" ON public.reward_state AS RESTRICTIVE FOR ALL TO authenticated
    USING (public.is_session_allowed()) WITH CHECK (public.is_session_allowed());
ALTER PUBLICATION supabase_realtime ADD TABLE public.reward_inbox;

CREATE FUNCTION public.queue_reward() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    IF TG_TABLE_NAME = 'point_activities' THEN
        IF NEW.action_type = 'points_reversed' THEN
            DELETE FROM reward_inbox WHERE user_id = NEW.user_id AND source_id = NEW.reference_id;
        ELSIF NEW.points > 0 AND NEW.action_type IN ('post_created','streak_bonus','comment_created','first_comment_bonus') THEN
            -- Coins and flames are for the moment itself. After a day the number says enough.
            DELETE FROM reward_inbox WHERE user_id = NEW.user_id AND kind IN ('points','streak') AND created_at < now() - interval '1 day';
            INSERT INTO reward_inbox (user_id, kind, key, points, source_id)
            VALUES (NEW.user_id, 'points', NEW.action_type::text, NEW.points, NEW.id);
        END IF;
    ELSIF TG_TABLE_NAME = 'achievements' THEN
        INSERT INTO reward_inbox (user_id, kind, key, details, source_id)
        VALUES (NEW.user_id, 'achievement', NEW.key, NEW.metadata || jsonb_strip_nulls(jsonb_build_object('week', NEW.period_start)), NEW.id);
    ELSIF TG_TABLE_NAME = 'checklist_progress' THEN
        INSERT INTO reward_inbox (user_id, kind, key) VALUES (NEW.user_id, 'step', NEW.step_key);
    END IF;
    RETURN NULL;
END $$;
CREATE TRIGGER queue_reward AFTER INSERT ON public.point_activities FOR EACH ROW EXECUTE FUNCTION public.queue_reward();
CREATE TRIGGER queue_reward AFTER INSERT ON public.achievements FOR EACH ROW EXECUTE FUNCTION public.queue_reward();
CREATE TRIGGER queue_reward AFTER INSERT ON public.checklist_progress FOR EACH ROW EXECUTE FUNCTION public.queue_reward();

-- A streak that grew by a post today plays once a day. A streak an admin restored,
-- or one that came back with an older post, is good news but not a reward moment.
CREATE FUNCTION public.queue_streak_reward() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE before integer := 0; before_day date; today date := et_day(now());
BEGIN
    IF TG_OP = 'UPDATE' THEN before := OLD.current_streak; before_day := OLD.last_post_day; END IF;
    IF NEW.current_streak > before AND NEW.last_post_day = today AND before_day IS DISTINCT FROM today THEN
        INSERT INTO reward_state AS s (user_id, streak_day) VALUES (NEW.user_id, today)
        ON CONFLICT (user_id) DO UPDATE SET streak_day = excluded.streak_day WHERE s.streak_day IS DISTINCT FROM excluded.streak_day;
        IF FOUND THEN
            INSERT INTO reward_inbox (user_id, kind, key, details)
            VALUES (NEW.user_id, 'streak', 'streak', jsonb_build_object('day', NEW.current_streak));
        END IF;
    ELSIF NEW.current_streak < before THEN
        -- The post was deleted before anyone saw the flame: the next post may play it.
        DELETE FROM reward_inbox WHERE user_id = NEW.user_id AND kind = 'streak';
        IF FOUND THEN UPDATE reward_state SET streak_day = NULL WHERE user_id = NEW.user_id; END IF;
    END IF;
    RETURN NULL;
END $$;
CREATE TRIGGER queue_streak_reward AFTER INSERT OR UPDATE ON public.member_streaks FOR EACH ROW EXECUTE FUNCTION public.queue_streak_reward();

-- For server code only: a tier 3 moment that has no achievement of its own, such as
-- the first provider who is interested in a request (docs/DESIGN.md §7.1).
CREATE FUNCTION public.queue_milestone(p_user uuid, p_title text, p_detail text DEFAULT NULL) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
    INSERT INTO reward_inbox (user_id, kind, key, details)
    VALUES (p_user, 'milestone', p_title, jsonb_strip_nulls(jsonb_build_object('detail', p_detail)))
$$;

-- 2. The member's own numbers, in one read --------------------------------------------
-- `waiting` is the part of `total` whose coins have not been played yet, so the top
-- bar can roll up when they land. `rank` is the place on this week's board.
CREATE FUNCTION public.my_game() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    WITH me AS (
        SELECT p.id, p.approved_at, COALESCE(p.role::text, 'user') = 'user' AS competes, et_day(now()) AS today, et_week(now()) AS week
        FROM profiles p WHERE p.id = auth.uid() AND is_session_allowed()
    ), board AS (
        SELECT b.user_id, b.rank FROM week_boards b WHERE b.week_start = et_week(now())
    ), last_week AS (
        SELECT c.week_start FROM closed_weeks c ORDER BY c.week_start DESC LIMIT 1
    ), steps AS (
        SELECT COALESCE(array_agg(c.step_key ORDER BY c.completed_at, c.step_key), '{}') AS done FROM checklist_progress c, me WHERE c.user_id = me.id
    )
    SELECT jsonb_build_object(
        'total', points.total,
        'this_week', points.this_week,
        'waiting', (SELECT COALESCE(sum(i.points), 0) FROM reward_inbox i WHERE i.user_id = me.id AND i.kind = 'points'),
        'competes', me.competes,
        'rank', (SELECT b.rank FROM board b WHERE b.user_id = me.id),
        'players', (SELECT count(*) FROM board),
        'week_ends_at', et_midnight(me.week + 7),
        'streak', jsonb_build_object(
            'current', CASE WHEN s.last_post_day = me.today OR streak_gap_covered(me.id, s.last_post_day, me.today) THEN s.current_streak ELSE 0 END,
            'longest', COALESCE(s.longest_streak, 0),
            'posted_today', COALESCE(s.last_post_day = me.today, false)),
        'steps', to_jsonb(steps.done),
        -- For "2 of 3" and the link of two checklist steps
        'commented_members', CASE WHEN NOT 'three_comments' = ANY(steps.done) THEN (
            SELECT count(DISTINCT p.author_id) FROM comments c JOIN posts p ON p.id = c.post_id
            WHERE c.author_id = me.id AND p.author_id <> me.id AND char_length(visible_text(c.content)) >= 20) END,
        'welcome_post', CASE WHEN NOT 'welcome_post_comment' = ANY(steps.done) THEN (
            SELECT p.id FROM posts p JOIN groups g ON g.id = p.group_id
            WHERE p.is_welcome AND p.author_id <> me.id AND can_access_group(me.id, g.id)
            ORDER BY is_group_member(g.id, me.id) DESC, g.name LIMIT 1) END,
        -- The first seven days, for the ring. Null before approval, after day 7, and for the team.
        'week_one', CASE WHEN me.competes AND now() < me.approved_at + interval '7 days' THEN jsonb_build_object(
            'points', (SELECT COALESCE(sum(a.points), 0) FROM point_activities a WHERE a.user_id = me.id),
            'day', floor(extract(epoch FROM now() - me.approved_at) / 86400)::integer + 1,
            'ends_at', me.approved_at + interval '7 days') END,
        -- The closed week whose results this member has not seen, if they were here for it
        'ceremony', (SELECT w.week_start FROM last_week w WHERE me.approved_at < et_midnight(w.week_start + 7)
            AND w.week_start > COALESCE((SELECT r.ceremony_week FROM reward_state r WHERE r.user_id = me.id), '-infinity')
            AND EXISTS (SELECT FROM weekly_standings t WHERE t.week_start = w.week_start)))
    FROM me CROSS JOIN steps CROSS JOIN LATERAL my_points() points LEFT JOIN member_streaks s ON s.user_id = me.id
$$;

-- Takes everything that is waiting, once, together with the numbers that go with it.
-- `age` is in seconds: a screen plays old rewards as "while you were away".
CREATE FUNCTION public.claim_rewards() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE items jsonb;
BEGIN
    IF auth.uid() IS NULL OR NOT is_session_allowed() THEN RAISE EXCEPTION 'Sign in to continue' USING ERRCODE = '42501'; END IF;
    -- The same lock as every point change, so the total and the rewards always agree.
    PERFORM lock_member_points(auth.uid());
    WITH taken AS (DELETE FROM reward_inbox WHERE user_id = auth.uid() RETURNING *)
    SELECT COALESCE(jsonb_agg(jsonb_build_object('kind', kind, 'key', key, 'points', points, 'details', details,
        'age', extract(epoch FROM now() - created_at)::integer) ORDER BY created_at, id), '[]') INTO items
    FROM taken WHERE kind NOT IN ('points','streak') OR created_at > now() - interval '1 day';
    RETURN my_game() || jsonb_build_object('rewards', items);
END $$;

-- True for the first screen that asks about a closed week, false ever after.
CREATE FUNCTION public.claim_ceremony(p_week date) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    IF auth.uid() IS NULL OR NOT is_session_allowed() THEN RAISE EXCEPTION 'Sign in to continue' USING ERRCODE = '42501'; END IF;
    IF NOT EXISTS (SELECT FROM closed_weeks WHERE week_start = p_week) THEN RETURN false; END IF;
    INSERT INTO reward_state AS s (user_id, ceremony_week) VALUES (auth.uid(), p_week)
    ON CONFLICT (user_id) DO UPDATE SET ceremony_week = excluded.ceremony_week
        WHERE s.ceremony_week IS NULL OR s.ceremony_week < excluded.ceremony_week;
    RETURN FOUND;
END $$;

-- 3. The boards ------------------------------------------------------------------------------
-- Same members, totals and order as leaderboard_weekly and leaderboard_all_time, plus
-- `previous_rank`: the place on this same board when today began in New York. It is null
-- for a member who was not on it yet, so on a Monday nobody has an arrow.
-- For a league, only points earned in that league count, and there are no badges.
-- The caller's own row always comes along, also below the limit.
CREATE FUNCTION public.game_board(p_period text DEFAULT 'week', p_group uuid DEFAULT NULL, p_limit integer DEFAULT 100)
RETURNS TABLE(user_id uuid, username text, display_name text, avatar_url text, points integer, rank integer, previous_rank integer, badge text, is_me boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    WITH counted AS (
        SELECT a.user_id, a.points, a.created_at, a.created_at < et_midnight(et_day(now())) AS earlier
        FROM point_activities a JOIN profiles p ON p.id = a.user_id
        WHERE auth.uid() IS NOT NULL AND is_session_allowed() AND p_period IN ('week','all')
          AND (p_period = 'all' OR a.created_at >= et_midnight(et_week(now())))
          AND (p_group IS NULL OR (a.group_id = p_group AND EXISTS (SELECT FROM groups g WHERE g.id = p_group AND g.kind = 'league')
               AND (can_access_group(auth.uid(), p_group) OR is_platform_admin(auth.uid()))))
          AND p.member_status = 'approved' AND COALESCE(p.role::text, 'user') = 'user'
          AND NOT (COALESCE(p.is_banned, false) AND (p.ban_expires_at IS NULL OR p.ban_expires_at > now()))
    ), board AS (
        SELECT c.user_id, sum(c.points)::integer AS points,
            row_number() OVER (ORDER BY sum(c.points) DESC, max(c.created_at), c.user_id)::integer AS rank
        FROM counted c GROUP BY c.user_id HAVING sum(c.points) > 0
    ), morning AS (
        SELECT c.user_id, row_number() OVER (ORDER BY sum(c.points) DESC, max(c.created_at), c.user_id)::integer AS rank
        FROM counted c WHERE c.earlier GROUP BY c.user_id HAVING sum(c.points) > 0
    )
    SELECT b.user_id, p.username, p.display_name, p.avatar_url, b.points, b.rank, m.rank,
        CASE WHEN p_group IS NULL THEN w.badge END, b.user_id = auth.uid()
    FROM board b JOIN profiles p ON p.id = b.user_id
    LEFT JOIN morning m ON m.user_id = b.user_id
    LEFT JOIN weekly_standings w ON w.user_id = b.user_id AND w.week_start = et_week(now()) - 7
    WHERE b.rank <= LEAST(GREATEST(p_limit, 1), 200) OR b.user_id = auth.uid()
    ORDER BY b.rank
$$;

-- 4. "The board changed" ----------------------------------------------------------------------
-- Members may not read each other's point rows, so the board cannot listen to them.
-- Instead, one empty message goes to everyone who has a board open, at most once per
-- transaction. It says nothing about who or how much; the screen then reads the board.
CREATE FUNCTION public.ping_boards() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    IF current_setting('powerbase.board_pinged', true) = 'yes' THEN RETURN NULL; END IF;
    PERFORM set_config('powerbase.board_pinged', 'yes', true);
    -- realtime.send() turns its own errors into warnings, so it cannot undo a post.
    PERFORM realtime.send('{}'::jsonb, 'changed', 'leaderboard', true);
    RETURN NULL;
END $$;
CREATE TRIGGER ping_boards AFTER INSERT ON public.point_activities FOR EACH STATEMENT EXECUTE FUNCTION public.ping_boards();
CREATE TRIGGER ping_boards AFTER INSERT ON public.closed_weeks FOR EACH STATEMENT EXECUTE FUNCTION public.ping_boards();
-- Listening only. Without an INSERT policy no client can send on a private topic.
CREATE POLICY "Members hear that the leaderboard changed" ON realtime.messages FOR SELECT TO authenticated
    USING (extension = 'broadcast' AND (SELECT realtime.topic()) = 'leaderboard' AND (SELECT public.is_session_allowed()));

REVOKE ALL ON FUNCTION public.queue_reward(), public.queue_streak_reward(), public.queue_milestone(uuid, text, text), public.ping_boards(),
    public.my_game(), public.claim_rewards(), public.claim_ceremony(date), public.game_board(text, uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.my_game(), public.claim_rewards(), public.claim_ceremony(date), public.game_board(text, uuid, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.queue_milestone(uuid, text, text) TO service_role;
