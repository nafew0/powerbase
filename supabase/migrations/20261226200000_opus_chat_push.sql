-- M3: chat for the mobile app, and push notifications (docs/MOBILE_PLAN.md §7).

-- ---------------------------------------------------------------- Chat

-- Everyone I chat with, newest first, in one call.
CREATE FUNCTION public.conversation_list(p_limit integer DEFAULT 200)
RETURNS TABLE (other jsonb, last_message text, last_at timestamptz, last_mine boolean, last_photo boolean, unread integer)
LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
    WITH latest AS (
        SELECT DISTINCT ON (other_id) * FROM (
            SELECT m.*, CASE WHEN m.sender_id = auth.uid() THEN m.recipient_id ELSE m.sender_id END AS other_id
            FROM messages m WHERE auth.uid() IN (m.sender_id, m.recipient_id)) mine
        ORDER BY other_id, created_at DESC, id DESC
    ), waiting AS (
        SELECT sender_id, count(*)::integer AS n FROM messages
        WHERE recipient_id = auth.uid() AND is_read IS NOT TRUE GROUP BY sender_id
    )
    SELECT jsonb_build_object('id', p.id, 'username', p.username, 'name', p.display_name, 'avatar_url', p.avatar_url, 'role', p.role,
               'online', coalesce(p.is_online AND p.last_seen_at > now() - interval '5 minutes', false)),
           l.content, l.created_at, l.sender_id = auth.uid(),
           EXISTS (SELECT 1 FROM assets a WHERE a.message_id = l.id AND a.asset_type = 'image'),
           coalesce(w.n, 0)
    FROM latest l JOIN profiles p ON p.id = l.other_id LEFT JOIN waiting w ON w.sender_id = l.other_id
    ORDER BY l.created_at DESC LIMIT least(greatest(p_limit, 1), 500)
$$;
REVOKE ALL ON FUNCTION public.conversation_list(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.conversation_list(integer) TO authenticated;

-- A message and its photos are saved together, or not at all.
CREATE FUNCTION public.send_message(p_to uuid, p_content text, p_photos jsonb DEFAULT '[]')
RETURNS uuid LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE made uuid; photo jsonb;
BEGIN
    IF jsonb_typeof(p_photos) <> 'array' OR jsonb_array_length(p_photos) > 4 THEN
        RAISE EXCEPTION 'A message can have up to 4 photos';
    END IF;
    IF coalesce(btrim(p_content), '') = '' AND jsonb_array_length(p_photos) = 0 THEN
        RAISE EXCEPTION 'A message or a photo is required';
    END IF;
    -- 'Attachment' is what the web writes for a photo without words.
    INSERT INTO messages (sender_id, recipient_id, content)
    VALUES (auth.uid(), p_to, coalesce(nullif(btrim(p_content), ''), 'Attachment')) RETURNING id INTO made;
    FOR photo IN SELECT * FROM jsonb_array_elements(p_photos) LOOP
        IF photo->>'key' NOT LIKE 'users/' || auth.uid()::text || '/messages/%' THEN RAISE EXCEPTION 'Invalid photo'; END IF;
        INSERT INTO assets (filename, file_url, storage_key, mime_type, asset_type, uploaded_by, message_id, created_at)
        VALUES ('photo.jpg', 'private:' || (photo->>'key'), photo->>'key', 'image/jpeg', 'image', auth.uid(), made, clock_timestamp());
    END LOOP;
    RETURN made;
END $$;
REVOKE ALL ON FUNCTION public.send_message(uuid, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_message(uuid, text, jsonb) TO authenticated;

-- Unread chats and unread alerts. A chat message is counted once, as a chat.
CREATE FUNCTION public.my_unread() RETURNS TABLE (messages integer, alerts integer)
LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
    SELECT (SELECT count(*)::integer FROM messages m WHERE m.recipient_id = auth.uid() AND m.is_read IS NOT TRUE),
           (SELECT count(*)::integer FROM notifications n WHERE n.user_id = auth.uid() AND n.is_read IS NOT TRUE AND n.type <> 'new_message')
$$;
REVOKE ALL ON FUNCTION public.my_unread() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_unread() TO authenticated;

-- ---------------------------------------------------------------- Reaction links

-- The page is /post/<id>. Reaction alerts pointed to /posts/<id>, which does not exist.
CREATE OR REPLACE FUNCTION public.notify_on_reaction()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    content_author_id UUID;
    reactor_name TEXT;
    notification_title TEXT;
    notification_link TEXT;
    user_prefs notification_preferences;
BEGIN
    SELECT display_name INTO reactor_name FROM profiles WHERE id = NEW.user_id;

    IF NEW.reactable_type = 'post' THEN
        SELECT author_id INTO content_author_id FROM posts WHERE id = NEW.reactable_id;
        notification_link := '/post/' || NEW.reactable_id;
        notification_title := reactor_name || ' reacted to your post';
    ELSIF NEW.reactable_type = 'comment' THEN
        SELECT author_id INTO content_author_id FROM comments WHERE id = NEW.reactable_id;
        SELECT '/post/' || post_id INTO notification_link FROM comments WHERE id = NEW.reactable_id;
        notification_title := reactor_name || ' reacted to your comment';
    ELSIF NEW.reactable_type = 'showcase' THEN
        SELECT author_id INTO content_author_id FROM showcases WHERE id = NEW.reactable_id;
        notification_link := '/showcase/' || NEW.reactable_id;
        notification_title := reactor_name || ' reacted to your showcase';
    END IF;

    IF content_author_id IS NOT NULL AND content_author_id != NEW.user_id THEN
        user_prefs := get_notification_preferences(content_author_id);
        IF COALESCE(user_prefs.notify_reactions, TRUE) THEN
            INSERT INTO notifications (user_id, type, title, link, email_pending)
            VALUES (content_author_id, 'new_reaction', notification_title, notification_link, FALSE);
        END IF;
    END IF;

    RETURN NEW;
END $$;
UPDATE public.notifications SET link = '/post/' || substr(link, 8) WHERE link LIKE '/posts/%';

-- ---------------------------------------------------------------- Push

-- Which alerts are also pushed. A type that is not listed here is never pushed.
-- `topic` is what a member can turn off (null: always sent). `private` hides the
-- text on the lock screen. New alert types add their own row in their migration.
CREATE TABLE public.push_rules (
    type text PRIMARY KEY,
    topic text,
    private boolean NOT NULL DEFAULT false
);
INSERT INTO public.push_rules (type, topic, private) VALUES
    ('application_decision', NULL, false),
    ('week_one', NULL, false),
    ('new_message', 'messages', true),
    ('new_comment', 'replies', false),
    ('comment_reply', 'replies', false),
    ('mention', 'replies', false),
    ('event_reminder', 'events', false);
ALTER TABLE public.push_rules ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_rules FROM anon, authenticated;

CREATE TABLE public.device_tokens (
    token text PRIMARY KEY CHECK (token ~ '^Expo(nent)?PushToken\[[^\]]{1,180}\]$'),
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    platform text NOT NULL CHECK (platform IN ('ios', 'android')),
    app_version text CHECK (char_length(app_version) <= 40),
    created_at timestamptz NOT NULL DEFAULT now(),
    last_seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX device_tokens_user ON public.device_tokens (user_id);
ALTER TABLE public.device_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.device_tokens FROM anon, authenticated;
GRANT SELECT, DELETE ON public.device_tokens TO authenticated;
CREATE POLICY "My own devices" ON public.device_tokens FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Remove my own devices" ON public.device_tokens FOR DELETE TO authenticated USING (user_id = auth.uid());

-- People waiting for approval can register too, so they hear the answer. A phone
-- belongs to whoever signed in on it last.
CREATE FUNCTION public.register_device(p_token text, p_platform text, p_version text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    IF auth.uid() IS NULL OR NOT onboarding_allowed() THEN RAISE EXCEPTION 'Account access is restricted'; END IF;
    INSERT INTO device_tokens (token, user_id, platform, app_version) VALUES (p_token, auth.uid(), p_platform, left(p_version, 40))
    ON CONFLICT (token) DO UPDATE SET user_id = excluded.user_id, platform = excluded.platform, app_version = excluded.app_version, last_seen_at = now();
END $$;
REVOKE ALL ON FUNCTION public.register_device(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_device(text, text, text) TO authenticated;

-- Topics a member turned off. No row means on.
CREATE TABLE public.push_muted (
    user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
    topic text NOT NULL CHECK (topic ~ '^[a-z_]{1,30}$'),
    PRIMARY KEY (user_id, topic)
);
ALTER TABLE public.push_muted ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_muted FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.push_muted TO authenticated;
CREATE POLICY "My own push choices" ON public.push_muted FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- The queue. The server empties it every few seconds (server/src/services/push.ts).
CREATE TABLE public.push_jobs (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    notification_id uuid NOT NULL REFERENCES public.notifications(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    attempts integer NOT NULL DEFAULT 0,
    next_try_at timestamptz NOT NULL DEFAULT now(),
    done_at timestamptz
);
CREATE INDEX push_jobs_waiting ON public.push_jobs (next_try_at) WHERE done_at IS NULL;
CREATE INDEX push_jobs_notification ON public.push_jobs (notification_id);
ALTER TABLE public.push_jobs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_jobs FROM anon, authenticated;

-- Expo answers in two steps; the second one says which phones no longer exist.
CREATE TABLE public.push_tickets (
    id text PRIMARY KEY,
    token text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.push_tickets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_tickets FROM anon, authenticated;

CREATE FUNCTION public.queue_push() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    INSERT INTO push_jobs (notification_id)
    SELECT NEW.id FROM push_rules r
    WHERE r.type = NEW.type::text
      AND EXISTS (SELECT 1 FROM device_tokens d WHERE d.user_id = NEW.user_id)
      AND NOT EXISTS (SELECT 1 FROM push_muted m WHERE m.user_id = NEW.user_id AND m.topic = r.topic);
    RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.queue_push() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER queue_push AFTER INSERT ON public.notifications FOR EACH ROW EXECUTE FUNCTION public.queue_push();

-- Hands jobs to one server at a time, with a longer wait after each failure.
-- Alerts already read, or too old to be useful, are dropped.
CREATE FUNCTION public.claim_push_jobs(p_limit integer DEFAULT 50)
RETURNS TABLE (id bigint, title text, body text, link text, tokens text[], badge integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    UPDATE push_jobs j SET done_at = now() FROM notifications n
    WHERE n.id = j.notification_id AND j.done_at IS NULL AND (
        n.is_read OR j.attempts >= 5 OR j.created_at < now() - interval '6 hours'
        OR (n.type = 'new_message' AND NOT EXISTS (
            SELECT 1 FROM messages m WHERE m.recipient_id = n.user_id AND m.is_read IS NOT TRUE AND '/messages/' || m.sender_id = n.link)));
    DELETE FROM push_jobs WHERE done_at < now() - interval '7 days';

    RETURN QUERY
    WITH picked AS (
        SELECT j.id FROM push_jobs j WHERE j.done_at IS NULL AND j.next_try_at <= now()
        ORDER BY j.id LIMIT least(greatest(p_limit, 1), 100) FOR UPDATE SKIP LOCKED
    ), claimed AS (
        UPDATE push_jobs j SET attempts = j.attempts + 1, next_try_at = now() + interval '1 minute' * power(2, j.attempts)
        FROM picked WHERE j.id = picked.id RETURNING j.id, j.notification_id
    )
    SELECT c.id, n.title, CASE WHEN r.private THEN NULL ELSE left(n.message, 180) END, n.link,
           array(SELECT d.token FROM device_tokens d WHERE d.user_id = n.user_id),
           (SELECT count(*)::integer FROM messages m WHERE m.recipient_id = n.user_id AND m.is_read IS NOT TRUE)
             + (SELECT count(*)::integer FROM notifications a WHERE a.user_id = n.user_id AND a.is_read IS NOT TRUE AND a.type <> 'new_message')
    FROM claimed c JOIN notifications n ON n.id = c.notification_id JOIN push_rules r ON r.type = n.type::text
    ORDER BY c.id;
END $$;
REVOKE ALL ON FUNCTION public.claim_push_jobs(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_push_jobs(integer) TO service_role;
GRANT ALL ON public.push_rules, public.device_tokens, public.push_muted, public.push_jobs, public.push_tickets TO service_role;
