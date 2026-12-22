-- P5 points engine, part 2: Dylan's rules, streaks, achievements, checklist.
-- docs/REWARD_CONTRACT.md is the agreement. Roost's trigger functions keep
-- their names and get new bodies; no Roost table or function is dropped.
--
-- How it stays fair:
--  * A point row is never edited. Removing content adds `points_reversed`,
--    restoring adds `points_restored`; both point at the original row.
--  * An original row is "live" while those cancel out. Bonuses and streaks look
--    at live rows only; the daily caps count every row, live or not, so
--    deleting and reposting never frees a slot.
--  * Everything that changes one member's points first takes that member's lock.

-- 1. Days and weeks in Eastern Time ------------------------------------------
CREATE FUNCTION public.et_day(p_at timestamptz) RETURNS date
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$ SELECT (p_at AT TIME ZONE 'America/New_York')::date $$;
CREATE FUNCTION public.et_week(p_at timestamptz) RETURNS date
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$ SELECT date_trunc('week', p_at AT TIME ZONE 'America/New_York')::date $$;
-- Midnight in New York, so a day is 23 or 25 hours long when the clocks change.
CREATE FUNCTION public.et_midnight(p_day date) RETURNS timestamptz
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$ SELECT p_day::timestamp AT TIME ZONE 'America/New_York' $$;

-- What a reader sees: no tags, comments, entities or invisible characters, and
-- runs of spaces count once.
CREATE FUNCTION public.visible_text(p_html text) RETURNS text
LANGUAGE plpgsql IMMUTABLE STRICT PARALLEL SAFE SET search_path = public, pg_temp AS $$
DECLARE t text := p_html;
BEGIN
    t := regexp_replace(t, '<(?:script|style)\y.*?</(?:script|style)>', '', 'gi');
    t := regexp_replace(t, '<!--.*?-->', '', 'g');
    t := regexp_replace(t, '</?[a-zA-Z][^>]*>', '', 'g');
    t := regexp_replace(t, '<[a-zA-Z/!][^>]*$', '');
    t := regexp_replace(t, '&(nbsp|ensp|emsp|thinsp|#160|#xa0);', ' ', 'gi');
    t := regexp_replace(t, '&(zwnj|zwj|shy|ZeroWidthSpace|#820[3-7]|#x200[b-f]|#173|#xad);', '', 'gi');
    t := regexp_replace(t, '&(#[0-9]+|#x[0-9a-f]+|[a-z][a-z0-9]*);', '_', 'gi');
    t := regexp_replace(t, '[\u00AD\u034F\u061C\u115F\u1160\u180B-\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u3164\uFEFF\uFFA0]', '', 'g');
    t := regexp_replace(t, '[\s\u00A0\u2000-\u200A\u202F\u205F\u3000]+', ' ', 'g');
    RETURN btrim(t);
END $$;

-- 2. Tables --------------------------------------------------------------------
CREATE TABLE public.achievements (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    key text NOT NULL CHECK (key IN ('first_post','first_comment','first_saved_contact','full_profile_unlocked',
        'checklist_complete','week_one_target','streak_7','streak_14','streak_30','weekly_gold','weekly_silver','weekly_bronze')),
    period_start date,
    metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE NULLS NOT DISTINCT (user_id, key, period_start),
    CHECK ((key LIKE 'weekly\_%') = (period_start IS NOT NULL))
);
CREATE TABLE public.member_streaks (
    user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
    current_streak integer NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
    longest_streak integer NOT NULL DEFAULT 0 CHECK (longest_streak >= current_streak),
    last_post_day date,
    updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.checklist_progress (
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    step_key text NOT NULL CHECK (step_key IN ('welcome_post_comment','basic_listing','intro_post','three_comments','first_saved_contact','read_rules')),
    completed_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, step_key)
);
-- Missed days an admin excused (the app was down). They join two runs of posting
-- days together and do not count as days themselves.
CREATE TABLE public.streak_restores (
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    day date NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, day)
);

ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_streaks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checklist_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.streak_restores ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.achievements, public.member_streaks, public.checklist_progress, public.streak_restores FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.achievements, public.member_streaks, public.checklist_progress, public.streak_restores TO authenticated;
GRANT ALL ON public.achievements, public.member_streaks, public.checklist_progress, public.streak_restores TO service_role;
DO $$
DECLARE t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['achievements','member_streaks','checklist_progress','streak_restores'] LOOP
        EXECUTE format('CREATE POLICY "Require active MFA-valid session" ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (public.is_session_allowed()) WITH CHECK (public.is_session_allowed())', t);
    END LOOP;
    FOREACH t IN ARRAY ARRAY['achievements','member_streaks','checklist_progress'] LOOP
        EXECUTE format('CREATE POLICY "Members read their own" ON public.%I FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_platform_admin(auth.uid()))', t);
        IF NOT EXISTS (SELECT FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename=t) THEN
            EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
        END IF;
    END LOOP;
    IF NOT EXISTS (SELECT FROM pg_publication_tables WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='point_activities') THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.point_activities;
    END IF;
END $$;
CREATE POLICY "Admins read restores" ON public.streak_restores FOR SELECT TO authenticated USING (public.is_platform_admin(auth.uid()));

-- Clients only ever read points (Roost left the write grants to RLS alone).
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.point_activities, public.leaderboard_entries FROM anon, authenticated;
REVOKE SELECT ON public.point_activities, public.leaderboard_entries FROM anon;

-- Deleting a league or classroom keeps the members' point history.
ALTER TABLE public.point_activities DROP CONSTRAINT point_activities_group_id_fkey,
    ADD CONSTRAINT point_activities_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.groups(id) ON DELETE SET NULL;
CREATE INDEX idx_point_activities_reference ON public.point_activities(reference_id) WHERE reference_id IS NOT NULL;
CREATE INDEX idx_point_activities_et_week ON public.point_activities(public.et_week(created_at), user_id);

-- 3. Posts and comments: the welcome post, and honest times ---------------------
ALTER TABLE public.posts ADD COLUMN is_welcome boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX posts_one_welcome_per_group ON public.posts(group_id) WHERE is_welcome;

-- The day a post counts for is the day it was written. A client may not send its
-- own time, change it later, or move a comment to another post. SECURITY INVOKER
-- tells table writes from the reviewed definer functions.
CREATE FUNCTION public.guard_post_facts() RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
    IF current_user NOT IN ('authenticated','anon') THEN RETURN NEW; END IF;
    IF TG_OP = 'INSERT' THEN
        NEW.created_at := now();
        NEW.is_welcome := false;
    ELSE
        NEW.created_at := OLD.created_at;
        IF NEW.is_welcome IS DISTINCT FROM OLD.is_welcome THEN RAISE EXCEPTION 'Only PowerBase admins choose the welcome post'; END IF;
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER guard_post_facts BEFORE INSERT OR UPDATE ON public.posts FOR EACH ROW EXECUTE FUNCTION public.guard_post_facts();
CREATE FUNCTION public.guard_comment_facts() RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
    IF current_user NOT IN ('authenticated','anon') THEN RETURN NEW; END IF;
    IF TG_OP = 'INSERT' THEN
        NEW.created_at := now();
    ELSE
        NEW.created_at := OLD.created_at;
        IF (NEW.post_id, NEW.recording_id, NEW.author_id, NEW.parent_comment_id)
            IS DISTINCT FROM (OLD.post_id, OLD.recording_id, OLD.author_id, OLD.parent_comment_id) THEN
            RAISE EXCEPTION 'A comment stays where it was written';
        END IF;
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER guard_comment_facts BEFORE INSERT OR UPDATE ON public.comments FOR EACH ROW EXECUTE FUNCTION public.guard_comment_facts();

-- 4. Building blocks (internal) --------------------------------------------------
CREATE FUNCTION public.lock_member_points(p_user uuid) RETURNS void
LANGUAGE sql VOLATILE SET search_path = public, pg_temp AS $$
    SELECT pg_advisory_xact_lock(hashtextextended('member_points:' || p_user::text, 0))
$$;

CREATE FUNCTION public.is_live_activity(p_activity uuid) RETURNS boolean
LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
    SELECT COALESCE(sum(points), 0) = 0 FROM point_activities
    WHERE reference_id = p_activity AND action_type IN ('points_reversed','points_restored')
$$;

-- P4 and P5 call this. A repeated award does nothing.
CREATE OR REPLACE FUNCTION public.award_achievement(
    p_user uuid, p_key text, p_period_start date DEFAULT NULL, p_metadata jsonb DEFAULT '{}'::jsonb
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    INSERT INTO achievements (user_id, key, period_start, metadata)
    VALUES (p_user, p_key, p_period_start, COALESCE(p_metadata, '{}'::jsonb))
    ON CONFLICT (user_id, key, period_start) DO NOTHING;
END $$;

-- P4 and P5 call this. A step stays ticked even if the content is deleted later;
-- the checklist earns no points, so there is nothing to farm.
CREATE OR REPLACE FUNCTION public.complete_checklist_step(p_user uuid, p_step text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    PERFORM lock_member_points(p_user);
    INSERT INTO checklist_progress (user_id, step_key) VALUES (p_user, p_step) ON CONFLICT DO NOTHING;
    IF FOUND AND (SELECT count(*) FROM checklist_progress WHERE user_id = p_user) = 6 THEN
        PERFORM award_achievement(p_user, 'checklist_complete');
    END IF;
END $$;

-- The streak as of one Eastern Time day. A streak day is a day with at least one
-- counted post that still exists. `days_before` is the run that ends just before
-- p_day (the streak bonus of that day's first post).
CREATE FUNCTION public.streak_stats(p_user uuid, p_day date,
    OUT days_before integer, OUT current integer, OUT longest integer, OUT last_day date
) LANGUAGE plpgsql STABLE SET search_path = public, pg_temp AS $$
DECLARE d date; previous date; run integer := 0; today boolean := false;
BEGIN
    longest := 0;
    FOR d IN SELECT DISTINCT et_day(a.created_at) FROM point_activities a
        WHERE a.user_id = p_user AND a.action_type = 'post_created'
          AND a.created_at < et_midnight(p_day + 1) AND is_live_activity(a.id)
        ORDER BY 1
    LOOP
        IF d = p_day THEN today := true; EXIT; END IF;
        run := CASE WHEN previous IS NOT NULL AND streak_gap_covered(p_user, previous, d) THEN run + 1 ELSE 1 END;
        longest := greatest(longest, run);
        previous := d;
    END LOOP;
    days_before := CASE WHEN previous IS NOT NULL AND streak_gap_covered(p_user, previous, p_day) THEN run ELSE 0 END;
    current := days_before + today::integer;
    longest := greatest(longest, current);
    last_day := CASE WHEN today THEN p_day ELSE previous END;
END $$;
-- True when every day strictly between the two was excused by an admin.
CREATE FUNCTION public.streak_gap_covered(p_user uuid, p_from date, p_to date) RETURNS boolean
LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
    SELECT p_to = p_from + 1 OR p_to - p_from - 1 =
        (SELECT count(*) FROM streak_restores WHERE user_id = p_user AND day > p_from AND day < p_to)
$$;

-- Writes member_streaks when something changed. Returns the current streak.
CREATE FUNCTION public.refresh_member_streak(p_user uuid, p_today date DEFAULT public.et_day(now())) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE s record;
BEGIN
    PERFORM lock_member_points(p_user);
    SELECT * INTO s FROM streak_stats(p_user, p_today);
    INSERT INTO member_streaks AS m (user_id, current_streak, longest_streak, last_post_day)
    VALUES (p_user, s.current, s.longest, s.last_day)
    ON CONFLICT (user_id) DO UPDATE SET current_streak = excluded.current_streak, longest_streak = excluded.longest_streak,
        last_post_day = excluded.last_post_day, updated_at = now()
    WHERE (m.current_streak, m.longest_streak, m.last_post_day)
        IS DISTINCT FROM (excluded.current_streak, excluded.longest_streak, excluded.last_post_day);
    RETURN s.current;
END $$;

-- 5. Counting a post --------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.trigger_post_points() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
    day date := et_day(NEW.created_at);
    place record; bonus integer; posts_today integer; live_today boolean;
BEGIN
    PERFORM lock_member_points(NEW.author_id);
    SELECT name, kind INTO place FROM groups WHERE id = NEW.group_id;
    IF place.kind = 'league' THEN PERFORM complete_checklist_step(NEW.author_id, 'intro_post'); END IF;

    -- An id that already earned (deleted and sent again) earns nothing.
    IF EXISTS (SELECT FROM point_activities WHERE reference_id = NEW.id) THEN RETURN NEW; END IF;

    SELECT count(*), COALESCE(bool_or(is_live_activity(id)), false) INTO posts_today, live_today
    FROM point_activities WHERE user_id = NEW.author_id AND action_type = 'post_created'
        AND created_at >= et_midnight(day) AND created_at < et_midnight(day + 1);
    IF posts_today >= 3 THEN RETURN NEW; END IF;

    INSERT INTO point_activities (user_id, group_id, action_type, points, description, reference_id, created_at)
    VALUES (NEW.author_id, NEW.group_id, 'post_created', 5, 'Posted in ' || COALESCE(place.name, 'the community'), NEW.id, NEW.created_at);

    IF NOT live_today THEN
        SELECT days_before INTO bonus FROM streak_stats(NEW.author_id, day);
        IF bonus > 0 THEN
            INSERT INTO point_activities (user_id, group_id, action_type, points, description, reference_id, created_at)
            VALUES (NEW.author_id, NEW.group_id, 'streak_bonus', bonus, format('Day %s streak', bonus + 1), NEW.id, NEW.created_at);
        END IF;
        IF bonus + 1 >= 7 THEN PERFORM award_achievement(NEW.author_id, 'streak_7'); END IF;
        IF bonus + 1 >= 14 THEN PERFORM award_achievement(NEW.author_id, 'streak_14'); END IF;
        IF bonus + 1 >= 30 THEN PERFORM award_achievement(NEW.author_id, 'streak_30'); END IF;
    END IF;
    PERFORM refresh_member_streak(NEW.author_id);
    PERFORM award_achievement(NEW.author_id, 'first_post');
    RETURN NEW;
END $$;

-- 6. Counting a comment -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.trigger_comment_points() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
    day date := et_day(NEW.created_at);
    host_group uuid; post_author uuid; lesson_author uuid; welcome boolean := false; place text;
BEGIN
    IF char_length(visible_text(NEW.content)) < 20 THEN RETURN NEW; END IF;
    IF NEW.post_id IS NOT NULL THEN
        SELECT group_id, author_id, is_welcome INTO host_group, post_author, welcome FROM posts WHERE id = NEW.post_id;
    END IF;
    IF NEW.recording_id IS NOT NULL THEN
        SELECT COALESCE(host_group, group_id), published_by INTO host_group, lesson_author FROM recordings WHERE id = NEW.recording_id;
    END IF;
    -- Not on your own post, and not under your own lesson.
    IF NEW.author_id IN (post_author, lesson_author) THEN RETURN NEW; END IF;

    PERFORM lock_member_points(NEW.author_id);
    IF welcome THEN PERFORM complete_checklist_step(NEW.author_id, 'welcome_post_comment'); END IF;
    IF NEW.post_id IS NOT NULL
        AND NOT EXISTS (SELECT FROM checklist_progress WHERE user_id = NEW.author_id AND step_key = 'three_comments')
        AND (SELECT count(DISTINCT p.author_id) FROM comments c JOIN posts p ON p.id = c.post_id
             WHERE c.author_id = NEW.author_id AND p.author_id <> NEW.author_id AND char_length(visible_text(c.content)) >= 20) >= 3
    THEN PERFORM complete_checklist_step(NEW.author_id, 'three_comments'); END IF;

    IF EXISTS (SELECT FROM point_activities WHERE reference_id = NEW.id) THEN RETURN NEW; END IF;
    IF (SELECT count(*) FROM point_activities WHERE user_id = NEW.author_id AND action_type = 'comment_created'
        AND created_at >= et_midnight(day) AND created_at < et_midnight(day + 1)) >= 10 THEN RETURN NEW; END IF;

    SELECT name INTO place FROM groups WHERE id = host_group;
    INSERT INTO point_activities (user_id, group_id, action_type, points, description, reference_id, created_at)
    VALUES (NEW.author_id, host_group, 'comment_created', 3, 'Commented in ' || COALESCE(place, 'the community'), NEW.id, NEW.created_at);
    IF NOT EXISTS (SELECT FROM point_activities a WHERE a.user_id = NEW.author_id AND a.action_type = 'first_comment_bonus' AND is_live_activity(a.id)) THEN
        INSERT INTO point_activities (user_id, group_id, action_type, points, description, reference_id, created_at)
        VALUES (NEW.author_id, host_group, 'first_comment_bonus', 5, 'Your first comment', NEW.id, NEW.created_at);
    END IF;
    PERFORM award_achievement(NEW.author_id, 'first_comment');
    RETURN NEW;
END $$;

-- Reactions and showcases earn nothing (events already stopped with the calendar).
CREATE OR REPLACE FUNCTION public.trigger_reaction_points() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.award_showcase_approval_points() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    RETURN NEW;
END $$;

-- 7. Taking points back and giving them back ---------------------------------------
-- For P8's hide and unhide, and for the delete triggers below. p_reference is the
-- post or comment. Only what that item earned moves: hiding a post leaves the
-- comments under it alone. Calling either twice changes nothing.
CREATE FUNCTION public.reverse_content_points(p_reference uuid, p_reason text DEFAULT NULL) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE owner uuid; a point_activities; taken integer := 0; was_post boolean := false;
BEGIN
    SELECT pa.user_id INTO owner FROM point_activities pa JOIN profiles p ON p.id = pa.user_id
    WHERE pa.reference_id = p_reference AND pa.action_type IN ('post_created','streak_bonus','comment_created','first_comment_bonus') LIMIT 1;
    IF owner IS NULL THEN RETURN 0; END IF;
    PERFORM lock_member_points(owner);
    FOR a IN SELECT * FROM point_activities WHERE reference_id = p_reference
        AND action_type IN ('post_created','streak_bonus','comment_created','first_comment_bonus')
        AND is_live_activity(id) ORDER BY action_type LOOP
        INSERT INTO point_activities (user_id, group_id, action_type, points, description, reference_id)
        VALUES (owner, a.group_id, 'points_reversed', -a.points,
            COALESCE(NULLIF(btrim(p_reason), ''), 'Removed') || CASE a.action_type
                WHEN 'streak_bonus' THEN ' (streak bonus)' WHEN 'first_comment_bonus' THEN ' (first comment bonus)' ELSE '' END, a.id);
        taken := taken + a.points;
        was_post := was_post OR a.action_type = 'post_created';
    END LOOP;
    IF was_post THEN PERFORM refresh_member_streak(owner); END IF;
    RETURN taken;
END $$;

-- A bonus that newer content already earned again stays with the newer content.
CREATE FUNCTION public.restore_content_points(p_reference uuid) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE owner uuid; a point_activities; given integer := 0; was_post boolean := false;
BEGIN
    SELECT pa.user_id INTO owner FROM point_activities pa JOIN profiles p ON p.id = pa.user_id
    WHERE pa.reference_id = p_reference AND pa.action_type IN ('post_created','streak_bonus','comment_created','first_comment_bonus') LIMIT 1;
    IF owner IS NULL THEN RETURN 0; END IF;
    PERFORM lock_member_points(owner);
    FOR a IN SELECT * FROM point_activities WHERE reference_id = p_reference
        AND action_type IN ('post_created','streak_bonus','comment_created','first_comment_bonus')
        AND NOT is_live_activity(id) ORDER BY action_type LOOP
        IF a.action_type = 'first_comment_bonus' AND EXISTS (SELECT FROM point_activities o WHERE o.user_id = owner
            AND o.action_type = 'first_comment_bonus' AND o.id <> a.id AND is_live_activity(o.id)) THEN CONTINUE; END IF;
        IF a.action_type = 'streak_bonus' AND EXISTS (SELECT FROM point_activities o WHERE o.user_id = owner
            AND o.action_type = 'streak_bonus' AND o.id <> a.id AND et_day(o.created_at) = et_day(a.created_at)
            AND is_live_activity(o.id)) THEN CONTINUE; END IF;
        INSERT INTO point_activities (user_id, group_id, action_type, points, description, reference_id)
        VALUES (owner, a.group_id, 'points_restored', a.points, 'Restored: ' || COALESCE(a.description, 'points'), a.id);
        given := given + a.points;
        was_post := was_post OR a.action_type = 'post_created';
    END LOOP;
    IF was_post THEN PERFORM refresh_member_streak(owner); END IF;
    RETURN given;
END $$;

-- Deleted content gives back what it earned. A comment that only disappears
-- because someone else removed the post, lesson or comment above it keeps its
-- points: its writer did nothing wrong, and nobody can lower a rival's total by
-- deleting a post. A member who deletes their own thread loses all of it.
-- Rows are handled in member order so two deletes cannot deadlock. When an
-- account is deleted its profile is already gone and its points go with it.
CREATE FUNCTION public.reverse_deleted_posts() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE r record;
BEGIN
    FOR r IN SELECT g.id, g.author_id FROM gone g WHERE EXISTS (SELECT FROM groups WHERE id = g.group_id) ORDER BY g.author_id, g.id LOOP
        PERFORM reverse_content_points(r.id, CASE WHEN r.author_id = auth.uid() THEN 'You deleted this post' ELSE 'Post removed' END);
    END LOOP;
    RETURN NULL;
END $$;
CREATE TRIGGER reverse_deleted_posts AFTER DELETE ON public.posts REFERENCING OLD TABLE AS gone
    FOR EACH STATEMENT EXECUTE FUNCTION public.reverse_deleted_posts();
CREATE FUNCTION public.reverse_deleted_comments() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE r record;
BEGIN
    FOR r IN SELECT g.id, g.author_id FROM gone g
        WHERE g.author_id = auth.uid()
           OR ((g.post_id IS NULL OR EXISTS (SELECT FROM posts WHERE id = g.post_id))
           AND (g.recording_id IS NULL OR EXISTS (SELECT FROM recordings WHERE id = g.recording_id))
           AND (g.parent_comment_id IS NULL OR EXISTS (SELECT FROM comments WHERE id = g.parent_comment_id)))
        ORDER BY g.author_id, g.id
    LOOP
        PERFORM reverse_content_points(r.id, CASE WHEN r.author_id = auth.uid() THEN 'You deleted this comment' ELSE 'Comment removed' END);
    END LOOP;
    RETURN NULL;
END $$;
CREATE TRIGGER reverse_deleted_comments AFTER DELETE ON public.comments REFERENCING OLD TABLE AS gone
    FOR EACH STATEMENT EXECUTE FUNCTION public.reverse_deleted_comments();

-- 8. Week-one target: 50 points in the first seven days --------------------------
CREATE FUNCTION public.check_week_one_target() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE deadline timestamptz; total integer;
BEGIN
    SELECT approved_at + interval '7 days' INTO deadline FROM profiles WHERE id = NEW.user_id;
    IF deadline IS NULL OR NEW.created_at >= deadline
        OR EXISTS (SELECT FROM achievements WHERE user_id = NEW.user_id AND key = 'week_one_target') THEN RETURN NULL; END IF;
    SELECT sum(points) INTO total FROM point_activities WHERE user_id = NEW.user_id AND created_at < deadline;
    IF total >= 50 THEN PERFORM award_achievement(NEW.user_id, 'week_one_target', NULL, jsonb_build_object('points', total)); END IF;
    RETURN NULL;
END $$;
CREATE TRIGGER check_week_one_target AFTER INSERT ON public.point_activities
    FOR EACH ROW WHEN (NEW.points > 0) EXECUTE FUNCTION public.check_week_one_target();

-- 9. A streak that missed a day goes back to 0 just after midnight ET -------------
CREATE FUNCTION public.expire_streaks(p_now timestamptz DEFAULT now()) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE m record; ended integer := 0;
BEGIN
    FOR m IN SELECT user_id FROM member_streaks WHERE current_streak > 0 AND last_post_day < et_day(p_now) - 1 ORDER BY user_id LOOP
        IF refresh_member_streak(m.user_id, et_day(p_now)) = 0 THEN ended := ended + 1; END IF;
    END LOOP;
    RETURN ended;
END $$;

-- 10. What members call --------------------------------------------------------------
-- P9's Library calls this when the rules page is read. Applicants can read the
-- rules while they wait, so it works for them too.
CREATE FUNCTION public.mark_rules_read() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    IF auth.uid() IS NULL OR NOT onboarding_allowed()
        OR EXISTS (SELECT FROM profiles WHERE id = auth.uid() AND member_status = 'declined')
    THEN RAISE EXCEPTION 'Sign in to continue'; END IF;
    PERFORM complete_checklist_step(auth.uid(), 'read_rules');
END $$;
-- The caller's own totals. Summing rows in the client stops at the API's row limit.
CREATE FUNCTION public.my_points() RETURNS TABLE(total integer, this_week integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT COALESCE(sum(points), 0)::integer,
        COALESCE(sum(points) FILTER (WHERE et_week(created_at) = et_week(now())), 0)::integer
    FROM point_activities WHERE user_id = auth.uid() AND is_session_allowed()
$$;

REVOKE ALL ON FUNCTION public.et_day(timestamptz), public.et_week(timestamptz), public.et_midnight(date), public.visible_text(text),
    public.guard_post_facts(), public.guard_comment_facts(), public.lock_member_points(uuid), public.is_live_activity(uuid),
    public.streak_stats(uuid, date), public.streak_gap_covered(uuid, date, date), public.refresh_member_streak(uuid, date),
    public.trigger_post_points(), public.trigger_comment_points(), public.trigger_reaction_points(), public.award_showcase_approval_points(),
    public.reverse_content_points(uuid, text), public.restore_content_points(uuid), public.reverse_deleted_posts(), public.reverse_deleted_comments(),
    public.check_week_one_target(), public.expire_streaks(timestamptz), public.mark_rules_read(), public.my_points(),
    public.award_achievement(uuid, text, date, jsonb), public.complete_checklist_step(uuid, text)
FROM PUBLIC, anon, authenticated;
-- Pure date helpers: the leaderboard views below use them as the reader.
GRANT EXECUTE ON FUNCTION public.et_day(timestamptz), public.et_week(timestamptz), public.et_midnight(date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_rules_read(), public.my_points() TO authenticated;
GRANT EXECUTE ON FUNCTION public.reverse_content_points(uuid, text), public.restore_content_points(uuid),
    public.refresh_member_streak(uuid, date), public.expire_streaks(timestamptz),
    public.award_achievement(uuid, text, date, jsonb), public.complete_checklist_step(uuid, text) TO service_role;
