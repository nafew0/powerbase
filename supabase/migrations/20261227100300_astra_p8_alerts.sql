-- P8, part 4: alerts, their emails, and what a member can turn off.
--
-- Every alert passes prepare_notification() on its way in. It alone decides:
-- not from someone you blocked, not to someone who has left, not when you turned
-- it off, and whether an email follows. A function that sends an alert only says
-- who, what and where. Phones keep their own list (push_rules, push_muted).

-- 1. Preferences -------------------------------------------------------------
ALTER TABLE public.notification_preferences
    ADD COLUMN notify_announcements boolean NOT NULL DEFAULT true,
    ADD COLUMN notify_events boolean NOT NULL DEFAULT true,
    ADD COLUMN notify_streak boolean NOT NULL DEFAULT true,
    ADD COLUMN email_requests boolean NOT NULL DEFAULT true,
    ADD COLUMN email_events boolean NOT NULL DEFAULT true,
    ADD COLUMN email_week_one boolean NOT NULL DEFAULT true,
    ADD COLUMN email_reports boolean NOT NULL DEFAULT true,
    -- A daily email about a game is too much, unless someone asks for it.
    ADD COLUMN email_streak boolean NOT NULL DEFAULT false;
ALTER POLICY "Users can update own notification preferences" ON public.notification_preferences USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.get_notification_preferences(p_user_id uuid) RETURNS notification_preferences
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE result public.notification_preferences;
BEGIN
    SELECT * INTO result FROM notification_preferences WHERE user_id = p_user_id;
    IF NOT FOUND THEN
        result := jsonb_populate_record(NULL::public.notification_preferences, '{"notify_comments":true,"notify_replies":true,"notify_mentions":true,
            "notify_messages":true,"notify_reactions":true,"notify_announcements":true,"notify_events":true,"notify_streak":true,
            "email_comments":true,"email_replies":true,"email_mentions":true,"email_messages":true,"email_announcements":true,"email_requests":true,
            "email_events":true,"email_week_one":true,"email_reports":true,"email_streak":false}');
        result.user_id := p_user_id;
    END IF;
    RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.get_notification_preferences(uuid) FROM PUBLIC, anon, authenticated;

-- alert_pref: the column that turns the alert off (null: always shown).
-- email_pref: the column that turns its email off ('always': no switch, null: no email).
CREATE TABLE public.alert_rules (type text PRIMARY KEY, alert_pref text, email_pref text);
ALTER TABLE public.alert_rules ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alert_rules FROM anon, authenticated;
GRANT ALL ON public.alert_rules TO service_role;
CREATE POLICY "Require active MFA-valid session" ON public.alert_rules AS RESTRICTIVE FOR ALL TO authenticated
    USING ((SELECT is_session_allowed())) WITH CHECK ((SELECT is_session_allowed()));
INSERT INTO public.alert_rules (type, alert_pref, email_pref) VALUES
    ('new_comment', 'notify_comments', 'email_comments'),
    ('comment_reply', 'notify_replies', 'email_replies'),
    ('mention', 'notify_mentions', 'email_mentions'),
    ('new_message', 'notify_messages', 'email_messages'),
    ('new_reaction', 'notify_reactions', NULL),
    ('announcement', 'notify_announcements', 'email_announcements'),
    ('new_event', 'notify_events', NULL),
    ('event_reminder', 'notify_events', 'email_events'),
    ('streak_reminder', 'notify_streak', 'email_streak'),
    ('request_routed', NULL, 'email_requests'),
    ('request_open', NULL, 'email_requests'),
    ('request_interest', NULL, 'email_requests'),
    ('request_recommendation', NULL, 'email_requests'),
    ('request_follow_up', NULL, 'email_requests'),
    ('week_one', NULL, 'email_week_one'),
    ('content_report', NULL, 'email_reports'),
    -- A warning has consequences, so it always reaches the member.
    ('moderation_notice', NULL, 'always');
-- The email about an application is sent by the server together with the decision (P3).

CREATE FUNCTION public.prepare_notification() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE rule alert_rules; choices jsonb;
BEGIN
    IF NEW.actor_id = NEW.user_id OR private.blocked_pair(NEW.user_id, NEW.actor_id) THEN RETURN NULL; END IF;
    IF NEW.type <> 'application_decision' AND (is_user_banned(NEW.user_id)
        OR NOT EXISTS (SELECT FROM profiles WHERE id = NEW.user_id AND (member_status = 'approved' OR role IN ('moderator', 'admin', 'superadmin')))) THEN RETURN NULL; END IF;
    SELECT * INTO rule FROM alert_rules WHERE type = NEW.type::text;
    choices := to_jsonb(get_notification_preferences(NEW.user_id));
    IF rule.alert_pref IS NOT NULL AND NOT coalesce((choices ->> rule.alert_pref)::boolean, true) THEN RETURN NULL; END IF;
    NEW.email_pending := rule.email_pref IS NOT NULL AND (rule.email_pref = 'always' OR coalesce((choices ->> rule.email_pref)::boolean, true));
    NEW.title := left(NEW.title, 200);
    RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.prepare_notification() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER prepare_notification BEFORE INSERT ON public.notifications FOR EACH ROW EXECUTE FUNCTION public.prepare_notification();

-- 2. Alerts between members --------------------------------------------------
CREATE OR REPLACE FUNCTION public.notify_on_comment() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE writer text; parent uuid; host uuid; excerpt text := left(visible_text(NEW.content), 100); page text := private.item_link('comment', NEW.id);
BEGIN
    SELECT display_name INTO writer FROM profiles WHERE id = NEW.author_id;
    SELECT author_id INTO parent FROM comments WHERE id = NEW.parent_comment_id;
    SELECT author_id INTO host FROM posts WHERE id = NEW.post_id;
    IF parent <> NEW.author_id THEN
        INSERT INTO notifications (user_id, type, title, message, link, actor_id, source_id)
        VALUES (parent, 'comment_reply', writer || ' replied to your comment', excerpt, page, NEW.author_id, NEW.id);
    END IF;
    IF host <> NEW.author_id AND host IS DISTINCT FROM parent THEN
        INSERT INTO notifications (user_id, type, title, message, link, actor_id, source_id)
        VALUES (host, 'new_comment', writer || ' commented on your post', excerpt, page, NEW.author_id, NEW.id);
    END IF;
    RETURN NEW;
END $$;

-- Only people who can open the page: before, a mention in a private classroom
-- sent its first words to someone outside. One comment alerts a person once.
CREATE OR REPLACE FUNCTION public.notify_on_mention() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE names text[] := extract_mentions(visible_text(NEW.content)); place uuid;
BEGIN
    IF array_length(names, 1) IS NULL THEN RETURN NEW; END IF;
    place := coalesce((SELECT group_id FROM posts WHERE id = NEW.post_id), (SELECT group_id FROM recordings WHERE id = NEW.recording_id));
    INSERT INTO notifications (user_id, type, title, message, link, actor_id, source_id)
    SELECT p.id, 'mention', (SELECT display_name FROM profiles WHERE id = NEW.author_id) || ' mentioned you', left(visible_text(NEW.content), 100),
        private.item_link('comment', NEW.id), NEW.author_id, NEW.id
    FROM profiles p WHERE lower(p.username) = ANY (names) AND p.id <> NEW.author_id
      AND NOT EXISTS (SELECT FROM notifications n WHERE n.user_id = p.id AND n.source_id = NEW.id)
      AND EXISTS (SELECT FROM groups g WHERE g.id = place AND (NOT g.is_private OR p.role IN ('admin', 'superadmin')
        OR EXISTS (SELECT FROM group_members m WHERE m.group_id = g.id AND m.user_id = p.id)));
    RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.notify_on_message() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    INSERT INTO notifications (user_id, type, title, message, link, actor_id, source_id)
    SELECT NEW.recipient_id, 'new_message', 'New message from ' || display_name, left(NEW.content, 100), '/messages/' || NEW.sender_id, NEW.sender_id, NEW.id
    FROM profiles WHERE id = NEW.sender_id;
    RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.notify_on_follow() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    INSERT INTO notifications (user_id, type, title, link, actor_id)
    SELECT NEW.following_id, 'new_follower', display_name || ' started following you', '/profile/' || username, NEW.follower_id FROM profiles WHERE id = NEW.follower_id;
    RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.notify_on_reaction() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE owner uuid; page text;
BEGIN
    CASE NEW.reactable_type
        WHEN 'post' THEN SELECT author_id, '/post/' || id INTO owner, page FROM posts WHERE id = NEW.reactable_id;
        WHEN 'comment' THEN SELECT author_id, private.item_link('comment', id) INTO owner, page FROM comments WHERE id = NEW.reactable_id;
        WHEN 'showcase' THEN SELECT author_id, '/showcase/' || id INTO owner, page FROM showcases WHERE id = NEW.reactable_id;
        ELSE RETURN NEW;
    END CASE;
    IF owner IS NOT NULL AND owner <> NEW.user_id THEN
        INSERT INTO notifications (user_id, type, title, link, actor_id, source_id)
        SELECT owner, 'new_reaction', display_name || ' reacted to your ' || NEW.reactable_type::text, page, NEW.user_id, NEW.reactable_id FROM profiles WHERE id = NEW.user_id;
    END IF;
    RETURN NEW;
END $$;

-- Requests: who is interested, and who is recommended, are people one can block
-- or who can leave. The buyer's identity is not stored with a provider's alert.
CREATE FUNCTION public.name_request_actor() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    IF TG_TABLE_NAME = 'request_interests' THEN
        UPDATE notifications SET actor_id = NEW.provider_id WHERE type = 'request_interest' AND actor_id IS NULL AND link = '/requests/' || NEW.request_id
            AND title = (SELECT display_name FROM profiles WHERE id = NEW.provider_id) || ' is interested';
    ELSE
        UPDATE notifications SET actor_id = NEW.member_id WHERE type = 'request_recommendation' AND actor_id IS NULL AND link = '/requests/' || NEW.request_id;
    END IF;
    RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.name_request_actor() FROM PUBLIC, anon, authenticated;
-- Deferred: the alert is written after the row, in the same transaction.
CREATE CONSTRAINT TRIGGER name_request_actor AFTER INSERT ON public.request_interests DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.name_request_actor();
CREATE CONSTRAINT TRIGGER name_request_actor AFTER INSERT OR UPDATE OF member_id ON public.request_recommendations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.name_request_actor();

-- 3. Announcements and pinned posts ------------------------------------------
-- It returned nothing, for everyone: inside the query, `user_id` meant the column
-- of announcement_dismissals, which is empty for exactly the rows it should find.
CREATE OR REPLACE FUNCTION public.get_active_announcements(user_id uuid, p_group_id uuid DEFAULT NULL)
RETURNS TABLE (id uuid, title varchar, content text, type announcement_type, scope announcement_scope, group_id uuid, is_dismissible boolean, created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT a.id, a.title, a.content, a.type, a.scope, a.group_id, a.is_dismissible, a.created_at
    FROM announcements a
    WHERE auth.uid() IS NOT NULL AND is_session_allowed() AND get_active_announcements.user_id = auth.uid() AND a.is_active
      AND NOT EXISTS (SELECT FROM announcement_dismissals d WHERE d.announcement_id = a.id AND d.user_id = auth.uid())
      AND (a.starts_at IS NULL OR a.starts_at <= now()) AND (a.expires_at IS NULL OR a.expires_at > now())
      AND (a.scope = 'global' OR (a.scope = 'group' AND a.group_id = p_group_id AND can_access_group(auth.uid(), a.group_id)))
    ORDER BY a.created_at DESC
$$;

-- What a scheduled job has already sent, so running it twice sends nothing twice.
CREATE TABLE public.sent_reminders (
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    what text NOT NULL,
    sent_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, what)
);
ALTER TABLE public.sent_reminders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sent_reminders FROM anon, authenticated;
GRANT ALL ON public.sent_reminders TO service_role;
CREATE POLICY "Require active MFA-valid session" ON public.sent_reminders AS RESTRICTIVE FOR ALL TO authenticated
    USING ((SELECT is_session_allowed())) WITH CHECK ((SELECT is_session_allowed()));

-- One alert for everyone in a group, or for every member when the group is null.
CREATE FUNCTION private.tell_group(p_group uuid, p_type notification_type, p_title text, p_message text, p_link text, p_source uuid, p_except uuid) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE told integer;
BEGIN
    INSERT INTO notifications (user_id, type, title, message, link, source_id)
    SELECT p.id, p_type, p_title, p_message, p_link, p_source FROM profiles p
    WHERE p.member_status = 'approved' AND p.id IS DISTINCT FROM p_except
      AND (p_group IS NULL OR EXISTS (SELECT FROM group_members m WHERE m.group_id = p_group AND m.user_id = p.id));
    GET DIAGNOSTICS told = ROW_COUNT;
    RETURN told;
END $$;

ALTER TABLE public.announcements ADD COLUMN notified_at timestamptz;
UPDATE public.announcements SET notified_at = created_at WHERE starts_at IS NULL OR starts_at <= now();
CREATE FUNCTION public.send_announcements(p_now timestamptz DEFAULT now()) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE a announcements; told integer := 0;
BEGIN
    FOR a IN UPDATE announcements SET notified_at = p_now WHERE notified_at IS NULL AND is_active
        AND (starts_at IS NULL OR starts_at <= p_now) AND (expires_at IS NULL OR expires_at > p_now) RETURNING * LOOP
        told := told + private.tell_group(a.group_id, 'announcement', a.title, left(a.content, 300),
            CASE WHEN a.group_id IS NULL THEN '/' ELSE (SELECT CASE kind WHEN 'classroom' THEN '/classrooms/' ELSE '/leagues/' END || slug FROM groups WHERE id = a.group_id) END,
            a.id, a.created_by);
    END LOOP;
    RETURN told;
END $$;
CREATE FUNCTION public.on_announcement() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN PERFORM send_announcements(); RETURN NULL; END $$;
CREATE TRIGGER send_announcements AFTER INSERT OR UPDATE OF is_active, starts_at, expires_at ON public.announcements FOR EACH STATEMENT EXECUTE FUNCTION public.on_announcement();

-- Dylan writes the winners' post and pins it: that is an announcement too. A
-- member's post that an admin pins is not, and a welcome post is not news.
CREATE FUNCTION public.on_post_pinned() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    IF NEW.is_welcome OR NEW.hidden_at IS NOT NULL OR NOT EXISTS (SELECT FROM profiles WHERE id = NEW.author_id AND role IN ('admin', 'superadmin'))
        OR EXISTS (SELECT FROM sent_reminders WHERE what = 'pin:' || NEW.id) THEN RETURN NULL; END IF;
    INSERT INTO sent_reminders (user_id, what) VALUES (NEW.author_id, 'pin:' || NEW.id);
    PERFORM private.tell_group(NEW.group_id, 'announcement', coalesce(nullif(btrim(NEW.title), ''), left(visible_text(NEW.content), 80)),
        'Pinned in ' || (SELECT name FROM groups WHERE id = NEW.group_id) || '. ' || left(visible_text(NEW.content), 200), '/post/' || NEW.id, NEW.id, NEW.author_id);
    RETURN NULL;
END $$;
CREATE TRIGGER announce_pinned AFTER INSERT ON public.posts FOR EACH ROW WHEN (NEW.is_pinned) EXECUTE FUNCTION public.on_post_pinned();
CREATE TRIGGER announce_newly_pinned AFTER UPDATE OF is_pinned ON public.posts FOR EACH ROW
    WHEN (NEW.is_pinned AND NOT coalesce(OLD.is_pinned, false)) EXECUTE FUNCTION public.on_post_pinned();

-- 4. Events ------------------------------------------------------------------
CREATE FUNCTION private.event_when(p_at timestamptz) RETURNS text
LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$ SELECT to_char(p_at AT TIME ZONE 'America/New_York', 'FMDy, FMMon FMDD at FMHH12:MI AM') || ' ET' $$;
CREATE FUNCTION public.on_new_event() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    IF NEW.start_time <= now() THEN RETURN NULL; END IF;
    PERFORM private.tell_group(NEW.group_id, 'new_event', left('New event: ' || NEW.title, 200),
        private.event_when(NEW.start_time) || coalesce('. ' || (SELECT name FROM groups WHERE id = NEW.group_id), ''), '/calendar?event=' || NEW.id, NEW.id, NEW.created_by);
    RETURN NULL;
END $$;
CREATE TRIGGER tell_members AFTER INSERT ON public.events FOR EACH ROW EXECUTE FUNCTION public.on_new_event();
CREATE FUNCTION public.on_event_gone() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN DELETE FROM notifications WHERE source_id = OLD.id AND type IN ('new_event', 'event_reminder'); RETURN NULL; END $$;
CREATE TRIGGER forget_alerts AFTER DELETE ON public.events FOR EACH ROW EXECUTE FUNCTION public.on_event_gone();

-- One reminder, in the hour before the start, for Going and Maybe. An event that
-- moves to a later time reminds again.
CREATE FUNCTION public.remind_events(p_now timestamptz DEFAULT now()) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE told integer;
BEGIN
    WITH due AS (
        INSERT INTO sent_reminders (user_id, what, sent_at)
        SELECT a.user_id, 'event:' || e.id || ':' || extract(epoch FROM e.start_time)::bigint, p_now
        FROM events e JOIN event_attendees a ON a.event_id = e.id AND a.status IN ('going', 'maybe')
        WHERE e.start_time > p_now AND e.start_time <= p_now + interval '1 hour'
          AND (e.group_id IS NULL OR EXISTS (SELECT FROM groups g WHERE g.id = e.group_id AND NOT g.is_private)
            OR EXISTS (SELECT FROM group_members m WHERE m.group_id = e.group_id AND m.user_id = a.user_id))
        ON CONFLICT DO NOTHING RETURNING user_id, split_part(what, ':', 2)::uuid AS event_id
    )
    INSERT INTO notifications (user_id, type, title, message, link, source_id)
    SELECT d.user_id, 'event_reminder', left('Starting soon: ' || e.title, 200),
        private.event_when(e.start_time) || coalesce('. ' || CASE WHEN e.is_virtual THEN 'Online' ELSE nullif(e.location, '') END, ''), '/calendar?event=' || e.id, e.id
    FROM due d JOIN events e ON e.id = d.event_id;
    GET DIAGNOSTICS told = ROW_COUNT;
    RETURN told;
END $$;

-- 5. The streak reminder -----------------------------------------------------
-- 8 pm in New York, for members who posted yesterday (or whose gap an admin
-- excused) and not yet today. Does nothing in any other hour.
CREATE FUNCTION public.remind_streaks(p_now timestamptz DEFAULT now()) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE today date := et_day(p_now); told integer;
BEGIN
    IF extract(hour FROM p_now AT TIME ZONE 'America/New_York') <> 20 THEN RETURN 0; END IF;
    WITH due AS (
        INSERT INTO sent_reminders (user_id, what, sent_at)
        SELECT s.user_id, 'streak:' || today, p_now FROM member_streaks s JOIN profiles p ON p.id = s.user_id AND p.member_status = 'approved'
        WHERE s.current_streak > 0 AND s.last_post_day < today AND streak_gap_covered(s.user_id, s.last_post_day, today)
        ON CONFLICT DO NOTHING RETURNING user_id
    )
    INSERT INTO notifications (user_id, type, title, message, link)
    SELECT d.user_id, 'streak_reminder', 'Your ' || s.current_streak || '-day streak ends tonight', 'Post before midnight Eastern to keep it.', '/?compose=1'
    FROM due d JOIN member_streaks s ON s.user_id = d.user_id;
    GET DIAGNOSTICS told = ROW_COUNT;
    RETURN told;
END $$;

CREATE FUNCTION public.run_alert_jobs(p_now timestamptz DEFAULT now()) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    PERFORM pg_advisory_xact_lock(hashtextextended('alert_jobs', 0));
    DELETE FROM sent_reminders WHERE sent_at < p_now - interval '60 days' AND what NOT LIKE 'pin:%';
    RETURN send_announcements(p_now) + remind_events(p_now) + remind_streaks(p_now);
END $$;
CREATE EXTENSION IF NOT EXISTS pg_cron;
SELECT cron.schedule('powerbase-alerts', '*/5 * * * *', 'SELECT public.run_alert_jobs()');

-- 6. Emails ------------------------------------------------------------------
-- The server takes what is waiting (server/src/services/notification-emails.ts).
-- A chat is quiet for ten minutes before it becomes an email, one per person,
-- and not when the message was read. Nothing older than two days is sent.
CREATE FUNCTION public.claim_notification_emails(p_limit integer DEFAULT 50)
RETURNS TABLE (id uuid, email text, name text, type notification_type, title text, message text, link text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    UPDATE notifications n SET email_pending = false WHERE n.email_pending AND (n.is_read OR n.created_at < now() - interval '2 days'
        OR (n.type = 'new_message' AND (
            NOT EXISTS (SELECT FROM messages m WHERE m.id = n.source_id AND m.is_read IS NOT TRUE)
            OR EXISTS (SELECT FROM notifications o WHERE o.user_id = n.user_id AND o.type = 'new_message' AND o.link = n.link
                AND (o.email_pending OR o.email_sent_at > now() - interval '1 hour') AND (o.created_at, o.id) < (n.created_at, n.id)))));
    RETURN QUERY
    WITH picked AS (
        SELECT n.id FROM notifications n WHERE n.email_pending AND (n.type <> 'new_message' OR n.created_at < now() - interval '10 minutes')
        ORDER BY n.created_at LIMIT least(greatest(p_limit, 1), 200) FOR UPDATE SKIP LOCKED
    ), claimed AS (UPDATE notifications n SET email_pending = false, email_sent_at = now() FROM picked WHERE n.id = picked.id RETURNING n.*)
    SELECT c.id, u.email::text, p.display_name, c.type, c.title, CASE WHEN c.type = 'new_message' THEN NULL ELSE c.message END, c.link
    FROM claimed c JOIN profiles p ON p.id = c.user_id JOIN auth.users u ON u.id = c.user_id WHERE u.email IS NOT NULL ORDER BY c.created_at;
END $$;
-- Sending failed: put it back for the next round.
CREATE FUNCTION public.return_notification_email(p_id uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$ UPDATE notifications SET email_pending = true, email_sent_at = NULL WHERE id = p_id $$;

REVOKE ALL ON FUNCTION public.send_announcements(timestamptz), public.on_announcement(), public.on_post_pinned(), public.on_new_event(), public.on_event_gone(),
    public.remind_events(timestamptz), public.remind_streaks(timestamptz), public.run_alert_jobs(timestamptz),
    public.claim_notification_emails(integer), public.return_notification_email(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_notification_emails(integer), public.return_notification_email(uuid) TO service_role;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA private TO authenticated, service_role;

-- 7. Phones ------------------------------------------------------------------
INSERT INTO public.push_rules (type, topic, private) VALUES
    ('announcement', 'announcements', false),
    ('new_event', 'events', false),
    ('streak_reminder', 'streak', false),
    ('content_report', 'reports', true),
    ('moderation_notice', NULL, true)
ON CONFLICT (type) DO NOTHING;
