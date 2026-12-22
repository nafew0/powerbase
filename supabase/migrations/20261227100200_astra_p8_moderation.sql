-- P8, part 3: reports, hiding, warnings, removals, blocked words and links.
--
-- Members report through report_item(). Admins read and decide through
-- admin_reports() and moderate_item(). No screen reads content_reports itself,
-- so there is no route that names the person who reported.

-- 1. Reports -----------------------------------------------------------------
CREATE TABLE public.content_reports (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    -- Null after that member deleted their account.
    reporter_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    member_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    kind text NOT NULL CHECK (kind IN ('post', 'comment', 'message', 'member')),
    target_id uuid NOT NULL,
    reason text NOT NULL CHECK (reason IN ('spam', 'harassment', 'inappropriate', 'scam', 'private_info', 'other')),
    note text CHECK (note = btrim(note) AND length(note) BETWEEN 1 AND 500),
    -- The item as it was at that moment. Editing or deleting it changes nothing here.
    snapshot jsonb NOT NULL DEFAULT '{}',
    status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'dismissed', 'handled')),
    created_at timestamptz NOT NULL DEFAULT now(),
    closed_at timestamptz,
    UNIQUE (reporter_id, kind, target_id),
    CHECK ((status = 'open') = (closed_at IS NULL))
);
CREATE INDEX content_reports_item ON public.content_reports (kind, target_id);
CREATE INDEX content_reports_open ON public.content_reports (created_at DESC) WHERE status = 'open';
CREATE INDEX content_reports_member ON public.content_reports (member_id);
ALTER TABLE public.content_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.content_reports FROM anon, authenticated;
CREATE POLICY "Require active MFA-valid session" ON public.content_reports AS RESTRICTIVE FOR ALL TO authenticated
    USING ((SELECT is_session_allowed())) WITH CHECK ((SELECT is_session_allowed()));

-- Every decision, for good. Rows are only added, never changed.
CREATE TABLE public.moderation_log (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    member_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    admin_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    action text NOT NULL CHECK (action IN ('dismissed', 'hidden', 'restored', 'warned', 'removed', 'suspended', 'readmitted')),
    reason text NOT NULL,
    kind text CHECK (kind IN ('post', 'comment', 'message', 'member')),
    target_id uuid,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX moderation_log_member ON public.moderation_log (member_id, created_at DESC);
CREATE INDEX moderation_log_item ON public.moderation_log (kind, target_id);
CREATE INDEX moderation_log_newest ON public.moderation_log (created_at DESC);
ALTER TABLE public.moderation_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.moderation_log FROM anon, authenticated;
GRANT SELECT ON public.moderation_log TO authenticated;
CREATE POLICY "Admins read the log" ON public.moderation_log FOR SELECT TO authenticated USING ((SELECT is_platform_admin(auth.uid())));
CREATE POLICY "Require active MFA-valid session" ON public.moderation_log AS RESTRICTIVE FOR ALL TO authenticated
    USING ((SELECT is_session_allowed())) WITH CHECK ((SELECT is_session_allowed()));

-- A removal reaches the log by every road: this screen, Users, the week-one list.
CREATE FUNCTION public.log_removal() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    IF current_setting('powerbase.moderating', true) = 'yes' THEN RETURN NULL; END IF;
    INSERT INTO moderation_log (member_id, admin_id, action, reason, kind, target_id)
    VALUES (NEW.id, coalesce(auth.uid(), NEW.banned_by),
        CASE WHEN NOT coalesce(NEW.is_banned, false) THEN 'readmitted' WHEN NEW.ban_expires_at IS NOT NULL THEN 'suspended' ELSE 'removed' END,
        coalesce(nullif(btrim(NEW.ban_reason), ''), CASE WHEN NEW.is_banned THEN 'No reason given' ELSE 'Let back in' END), 'member', NEW.id);
    RETURN NULL;
END $$;
CREATE TRIGGER log_removal AFTER UPDATE OF is_banned ON public.profiles FOR EACH ROW
    WHEN (coalesce(OLD.is_banned, false) IS DISTINCT FROM coalesce(NEW.is_banned, false)) EXECUTE FUNCTION public.log_removal();
INSERT INTO public.moderation_log (member_id, admin_id, action, reason, kind, target_id, created_at)
    SELECT id, banned_by, CASE WHEN ban_expires_at IS NULL THEN 'removed' ELSE 'suspended' END,
        coalesce(nullif(btrim(ban_reason), ''), 'No reason given'), 'member', id, coalesce(banned_at, now()) FROM public.profiles WHERE is_banned;

-- Where an item can be opened. Null for a chat message.
CREATE FUNCTION private.item_link(p_kind text, p_target uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT CASE p_kind
        WHEN 'post' THEN '/post/' || p_target
        WHEN 'member' THEN (SELECT '/profile/' || username FROM profiles WHERE id = p_target)
        WHEN 'comment' THEN (SELECT coalesce('/post/' || c.post_id, '/classrooms/' || g.slug || '?lesson=' || c.recording_id)
            FROM comments c LEFT JOIN recordings r ON r.id = c.recording_id LEFT JOIN groups g ON g.id = r.group_id WHERE c.id = p_target) END
$$;

-- What the admin will see. A chat stays private: only the reported message and
-- the two messages before and after it, never the whole conversation.
CREATE FUNCTION private.report_snapshot(p_kind text, p_target uuid, p_reporter uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT CASE p_kind
        WHEN 'post' THEN (SELECT jsonb_build_object('title', p.title, 'content', p.content, 'written_at', p.created_at, 'where', g.name,
                'photos', (SELECT coalesce(jsonb_agg(a.file_url ORDER BY a.created_at), '[]') FROM assets a WHERE a.post_id = p.id AND a.asset_type = 'image'))
            FROM posts p JOIN groups g ON g.id = p.group_id WHERE p.id = p_target)
        WHEN 'comment' THEN (SELECT jsonb_build_object('content', c.content, 'written_at', c.created_at,
                'where', coalesce(nullif(p.title, ''), left(visible_text(p.content), 60), r.title))
            FROM comments c LEFT JOIN posts p ON p.id = c.post_id LEFT JOIN recordings r ON r.id = c.recording_id WHERE c.id = p_target)
        WHEN 'member' THEN (SELECT jsonb_build_object('title', p.display_name, 'content', concat_ws(E'\n', b.headline, b.bio), 'avatar_url', p.avatar_url)
            FROM profiles p LEFT JOIN business_profiles b ON b.user_id = p.id WHERE p.id = p_target)
        WHEN 'message' THEN (SELECT jsonb_build_object('content', m.content, 'written_at', m.created_at,
                'photos', (SELECT coalesce(jsonb_agg(a.file_url ORDER BY a.created_at), '[]') FROM assets a WHERE a.message_id = m.id AND a.asset_type = 'image'),
                'context', (SELECT jsonb_agg(jsonb_build_object('content', n.content, 'at', n.created_at, 'from_reporter', n.sender_id = p_reporter,
                        'reported', n.id = m.id) ORDER BY n.created_at, n.id)
                    FROM (SELECT * FROM (SELECT * FROM messages x WHERE (x.sender_id, x.recipient_id) IN ((m.sender_id, m.recipient_id), (m.recipient_id, m.sender_id))
                              AND (x.created_at, x.id) <= (m.created_at, m.id) ORDER BY x.created_at DESC, x.id DESC LIMIT 3) before
                          UNION SELECT * FROM (SELECT * FROM messages x WHERE (x.sender_id, x.recipient_id) IN ((m.sender_id, m.recipient_id), (m.recipient_id, m.sender_id))
                              AND (x.created_at, x.id) > (m.created_at, m.id) ORDER BY x.created_at, x.id LIMIT 2) after) n))
            FROM messages m WHERE m.id = p_target) END
$$;

-- Tell every admin, except the one it is about and the one who sent it. While an
-- alert of the past day is unread it is updated, so ten reports are not ten alerts.
CREATE FUNCTION private.tell_admins(p_title text, p_message text, p_link text, p_about uuid, p_from uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE admin uuid;
BEGIN
    FOR admin IN SELECT id FROM profiles WHERE role IN ('admin', 'superadmin') AND id IS DISTINCT FROM p_about AND id IS DISTINCT FROM p_from LOOP
        UPDATE notifications SET title = p_title, message = p_message, created_at = now()
        WHERE id = (SELECT id FROM notifications WHERE user_id = admin AND type = 'content_report' AND link = p_link AND NOT is_read
            AND created_at > now() - interval '1 day' ORDER BY created_at DESC LIMIT 1);
        IF NOT FOUND THEN
            INSERT INTO notifications (user_id, type, title, message, link) VALUES (admin, 'content_report', p_title, p_message, p_link);
        END IF;
    END LOOP;
END $$;

-- Runs with the owner's rights, so it is only reached through report_item(),
-- which has already read the item as the member.
CREATE FUNCTION private.store_report(p_kind text, p_target uuid, p_about uuid, p_reason text, p_note text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE actor uuid := auth.uid(); note text := nullif(btrim(p_note), '');
BEGIN
    IF p_reason IS NULL OR p_reason NOT IN ('spam', 'harassment', 'inappropriate', 'scam', 'private_info', 'other') THEN RAISE EXCEPTION 'Choose a reason'; END IF;
    IF length(note) > 500 THEN RAISE EXCEPTION 'Keep it to 500 characters'; END IF;
    IF p_about = actor THEN RAISE EXCEPTION 'You cannot report yourself'; END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended('content_reports:' || actor, 0));
    IF EXISTS (SELECT FROM content_reports WHERE reporter_id = actor AND kind = p_kind AND target_id = p_target) THEN RAISE EXCEPTION 'You already reported this'; END IF;
    IF (SELECT count(*) FROM content_reports WHERE reporter_id = actor AND created_at > now() - interval '1 day') >= 20 THEN
        RAISE EXCEPTION 'You sent 20 reports today. Try again tomorrow';
    END IF;
    INSERT INTO content_reports (reporter_id, member_id, kind, target_id, reason, note, snapshot)
    VALUES (actor, nullif(p_about, private.former_member()), p_kind, p_target, p_reason, note, private.report_snapshot(p_kind, p_target, actor));
    PERFORM private.tell_admins('A new report', CASE p_kind WHEN 'post' THEN 'A post was reported.' WHEN 'comment' THEN 'A comment was reported.'
        WHEN 'message' THEN 'A chat message was reported.' ELSE 'A member was reported.' END, '/admin/reports', p_about, actor);
END $$;

-- Security invoker on purpose: it reads the item under the member's own rules, so
-- nobody can report, or test for, something they cannot see.
CREATE FUNCTION public.report_item(p_kind text, p_target uuid, p_reason text, p_note text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
DECLARE about uuid;
BEGIN
    IF auth.uid() IS NULL OR NOT is_session_allowed() THEN RAISE EXCEPTION 'Sign in to continue'; END IF;
    CASE p_kind
        WHEN 'post' THEN SELECT author_id INTO about FROM posts WHERE id = p_target;
        WHEN 'comment' THEN SELECT author_id INTO about FROM comments WHERE id = p_target;
        WHEN 'message' THEN SELECT sender_id INTO about FROM messages WHERE id = p_target;
        WHEN 'member' THEN SELECT id INTO about FROM profiles WHERE id = p_target AND member_status = 'approved';
        ELSE RAISE EXCEPTION 'Choose what to report';
    END CASE;
    IF about IS NULL THEN RAISE EXCEPTION 'This is no longer available'; END IF;
    PERFORM private.store_report(p_kind, p_target, about, p_reason, p_note);
END $$;
REVOKE ALL ON FUNCTION public.report_item(text, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.report_item(text, uuid, text, text) TO authenticated;

-- 2. Decisions ---------------------------------------------------------------
-- One item, one action, one reason. PowerBase admins only: document 17 leaves
-- reviewing reports by moderators to version 2.
CREATE FUNCTION public.moderate_item(p_kind text, p_target uuid, p_action text, p_reason text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE actor uuid := auth.uid(); about uuid; why text; link text; noun text := CASE p_kind WHEN 'post' THEN 'post' ELSE 'comment' END; done text;
BEGIN
    PERFORM require_points_admin();
    why := clean_reason(p_reason);
    IF p_kind NOT IN ('post', 'comment', 'message', 'member') OR p_action NOT IN ('dismiss', 'hide', 'restore', 'warn', 'remove') OR p_kind IS NULL OR p_action IS NULL
    THEN RAISE EXCEPTION 'Choose an action'; END IF;
    about := CASE p_kind WHEN 'post' THEN (SELECT author_id FROM posts WHERE id = p_target) WHEN 'comment' THEN (SELECT author_id FROM comments WHERE id = p_target)
        WHEN 'member' THEN (SELECT id FROM profiles WHERE id = p_target) END;
    -- The item may be gone, or be a message, which admins only know from the report.
    IF about IS NULL THEN SELECT member_id INTO about FROM content_reports WHERE kind = p_kind AND target_id = p_target ORDER BY created_at LIMIT 1; END IF;
    IF about IS NULL AND NOT EXISTS (SELECT FROM content_reports WHERE kind = p_kind AND target_id = p_target) THEN RAISE EXCEPTION 'This is no longer available'; END IF;
    about := nullif(about, private.former_member());
    IF about = actor THEN RAISE EXCEPTION 'Another admin has to decide about you'; END IF;
    link := private.item_link(p_kind, p_target);

    IF p_action = 'dismiss' THEN
        IF NOT EXISTS (SELECT FROM content_reports WHERE kind = p_kind AND target_id = p_target AND status = 'open') THEN RAISE EXCEPTION 'This report is already closed'; END IF;
    ELSIF p_action IN ('hide', 'restore') THEN
        IF p_kind NOT IN ('post', 'comment') THEN RAISE EXCEPTION 'Only posts and comments can be hidden'; END IF;
        IF p_kind = 'post' THEN
            UPDATE posts SET hidden_at = CASE WHEN p_action = 'hide' THEN now() END, is_pinned = is_pinned AND p_action <> 'hide', is_welcome = is_welcome AND p_action <> 'hide'
                WHERE id = p_target AND (hidden_at IS NULL) = (p_action = 'hide');
        ELSE
            UPDATE comments SET hidden_at = CASE WHEN p_action = 'hide' THEN now() END WHERE id = p_target AND (hidden_at IS NULL) = (p_action = 'hide');
        END IF;
        IF NOT FOUND THEN RAISE EXCEPTION 'This % is already %, or no longer there', noun, CASE p_action WHEN 'hide' THEN 'hidden' ELSE 'visible' END; END IF;
        IF p_action = 'hide' THEN
            PERFORM reverse_content_points(p_target, 'Your ' || noun || ' was hidden');
            -- Alerts repeat the first words of a comment, so they go too.
            DELETE FROM notifications WHERE source_id = p_target OR (p_kind = 'post' AND notifications.link = '/post/' || p_target AND user_id IS DISTINCT FROM about);
        ELSE
            PERFORM restore_content_points(p_target);
        END IF;
        IF about IS NOT NULL THEN
            INSERT INTO notifications (user_id, type, title, message, link) VALUES (about, 'moderation_notice',
                CASE p_action WHEN 'hide' THEN 'Your ' || noun || ' was hidden' ELSE 'Your ' || noun || ' is visible again' END, why, link);
        END IF;
    ELSE
        IF about IS NULL THEN RAISE EXCEPTION 'This member has already left'; END IF;
        IF p_action = 'warn' THEN
            INSERT INTO notifications (user_id, type, title, message, link) VALUES (about, 'moderation_notice', 'A warning from PowerBase', why,
                CASE WHEN p_kind IN ('post', 'comment') AND link IS NOT NULL THEN link ELSE '/library' END);
        ELSE
            IF is_user_banned(about) THEN RAISE EXCEPTION 'This member is already removed'; END IF;
            PERFORM set_config('powerbase.moderating', 'yes', true);
            PERFORM ban_user(about, actor, why, NULL);
            PERFORM set_config('powerbase.moderating', '', true);
        END IF;
    END IF;

    done := CASE p_action WHEN 'dismiss' THEN 'dismissed' WHEN 'hide' THEN 'hidden' WHEN 'restore' THEN 'restored' WHEN 'warn' THEN 'warned' ELSE 'removed' END;
    INSERT INTO moderation_log (member_id, admin_id, action, reason, kind, target_id) VALUES (about, actor, done, why, p_kind, p_target);
    IF p_action <> 'restore' THEN
        UPDATE content_reports SET status = CASE p_action WHEN 'dismiss' THEN 'dismissed' ELSE 'handled' END, closed_at = now()
            WHERE kind = p_kind AND target_id = p_target AND status = 'open';
    END IF;
END $$;

-- The queue: one row per item, newest report first. An admin who is reported
-- sees the item, but not who reported it, and cannot decide about it.
CREATE FUNCTION public.admin_reports(p_state text DEFAULT 'open', p_limit integer DEFAULT 20, p_offset integer DEFAULT 0) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    PERFORM require_points_admin();
    RETURN (WITH items AS (
        SELECT kind, target_id, (array_agg(member_id ORDER BY created_at) FILTER (WHERE member_id IS NOT NULL))[1] AS member_id,
            max(created_at) AS newest, count(*) AS reports, bool_or(status = 'open') AS is_open, (array_agg(snapshot ORDER BY created_at))[1] AS snapshot
        FROM content_reports GROUP BY kind, target_id
    ), matching AS (SELECT * FROM items WHERE is_open = (p_state IS DISTINCT FROM 'closed')),
    page AS (SELECT * FROM matching ORDER BY newest DESC, target_id LIMIT least(greatest(coalesce(p_limit, 20), 1), 50) OFFSET greatest(coalesce(p_offset, 0), 0))
    SELECT jsonb_build_object('total', (SELECT count(*) FROM matching), 'open', (SELECT count(*) FROM items WHERE is_open), 'rows', coalesce(jsonb_agg(jsonb_build_object(
        'kind', i.kind, 'target_id', i.target_id, 'is_open', i.is_open, 'reports', i.reports, 'newest', i.newest, 'snapshot', i.snapshot,
        'about_me', i.member_id IS NOT DISTINCT FROM auth.uid(),
        'member', (SELECT jsonb_build_object('id', p.id, 'username', p.username, 'display_name', p.display_name, 'avatar_url', p.avatar_url, 'role', p.role,
                'removed', is_user_banned(p.id),
                'warnings', (SELECT count(*) FROM moderation_log l WHERE l.member_id = p.id AND l.action = 'warned'),
                'hidden', (SELECT count(*) FROM moderation_log l WHERE l.member_id = p.id AND l.action = 'hidden'))
            FROM profiles p WHERE p.id = i.member_id),
        'link', private.item_link(i.kind, i.target_id),
        'state', CASE i.kind
            WHEN 'post' THEN coalesce((SELECT CASE WHEN p.hidden_at IS NOT NULL THEN 'hidden' WHEN p.content IS DISTINCT FROM i.snapshot ->> 'content' THEN 'edited' ELSE 'visible' END FROM posts p WHERE p.id = i.target_id), 'deleted')
            WHEN 'comment' THEN coalesce((SELECT CASE WHEN c.hidden_at IS NOT NULL THEN 'hidden' WHEN c.content IS DISTINCT FROM i.snapshot ->> 'content' THEN 'edited' ELSE 'visible' END FROM comments c WHERE c.id = i.target_id), 'deleted')
            ELSE 'visible' END,
        'by', (SELECT jsonb_agg(jsonb_build_object('reason', r.reason, 'note', r.note, 'at', r.created_at, 'status', r.status,
                'reporter', CASE WHEN i.member_id IS DISTINCT FROM auth.uid() THEN (SELECT jsonb_build_object('username', q.username, 'display_name', q.display_name) FROM profiles q WHERE q.id = r.reporter_id) END)
                ORDER BY r.created_at DESC) FROM content_reports r WHERE r.kind = i.kind AND r.target_id = i.target_id),
        'decisions', (SELECT coalesce(jsonb_agg(jsonb_build_object('action', l.action, 'reason', l.reason, 'at', l.created_at, 'admin', (SELECT display_name FROM profiles a WHERE a.id = l.admin_id))
                ORDER BY l.created_at DESC), '[]') FROM moderation_log l WHERE l.kind = i.kind AND l.target_id = i.target_id)
        ) ORDER BY i.newest DESC, i.target_id), '[]')) FROM page i);
END $$;

-- The permanent record, for one member or for everyone.
CREATE FUNCTION public.admin_moderation_log(p_member uuid DEFAULT NULL, p_limit integer DEFAULT 30, p_offset integer DEFAULT 0) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    PERFORM require_points_admin();
    RETURN (WITH matching AS (SELECT * FROM moderation_log WHERE p_member IS NULL OR member_id = p_member),
    page AS (SELECT * FROM matching ORDER BY created_at DESC, id LIMIT least(greatest(coalesce(p_limit, 30), 1), 100) OFFSET greatest(coalesce(p_offset, 0), 0))
    SELECT jsonb_build_object('total', (SELECT count(*) FROM matching), 'rows', coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'action', l.action, 'reason', l.reason,
        'kind', l.kind, 'at', l.created_at, 'link', private.item_link(l.kind, l.target_id),
        'member', (SELECT jsonb_build_object('id', p.id, 'username', p.username, 'display_name', p.display_name, 'avatar_url', p.avatar_url) FROM profiles p WHERE p.id = l.member_id),
        'admin', (SELECT display_name FROM profiles p WHERE p.id = l.admin_id)) ORDER BY l.created_at DESC, l.id), '[]')) FROM page l);
END $$;
REVOKE ALL ON FUNCTION public.moderate_item(text, uuid, text, text), public.admin_reports(text, integer, integer),
    public.admin_moderation_log(uuid, integer, integer), public.log_removal() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.moderate_item(text, uuid, text, text), public.admin_reports(text, integer, integer),
    public.admin_moderation_log(uuid, integer, integer) TO authenticated;

-- Admins also hear about a "points look wrong" report (P5 left this open).
CREATE FUNCTION public.on_points_report() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    PERFORM private.tell_admins('Points look wrong', 'A member asked about their points.', '/admin/points', NEW.user_id, NEW.user_id);
    RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.on_points_report() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER tell_admins AFTER INSERT ON public.point_reports FOR EACH ROW EXECUTE FUNCTION public.on_points_report();

-- 3. Blocked words and links -------------------------------------------------
CREATE TABLE public.blocked_words (
    word text PRIMARY KEY CHECK (word = lower(btrim(word)) AND length(word) BETWEEN 2 AND 40 AND word ~ '^[[:alnum:]](.*[[:alnum:]])?$'),
    created_by uuid DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.blocked_words ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.blocked_words FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.blocked_words TO authenticated;
CREATE POLICY "Admins manage blocked words" ON public.blocked_words FOR ALL TO authenticated
    USING ((SELECT is_platform_admin(auth.uid()))) WITH CHECK ((SELECT is_platform_admin(auth.uid())));
CREATE POLICY "Require active MFA-valid session" ON public.blocked_words AS RESTRICTIVE FOR ALL TO authenticated
    USING ((SELECT is_session_allowed())) WITH CHECK ((SELECT is_session_allowed()));
-- A first list: strong swearing, slurs and threats. Words with an ordinary
-- meaning are left out, because a false alarm stops an honest post.
INSERT INTO public.blocked_words (word) VALUES ('fuck'), ('fucking'), ('fucker'), ('motherfucker'), ('shit'), ('bullshit'), ('bitch'), ('asshole'), ('cunt'),
    ('whore'), ('slut'), ('nigger'), ('nigga'), ('faggot'), ('kike'), ('wetback'), ('retard'), ('kill yourself'), ('kys');

-- The first blocked word in a text, or null. Both ways of reading a formatted
-- text: "f<b>oo</b>" is one word, "end</p><p>start" is two.
CREATE FUNCTION private.find_blocked_word(p_text text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT b.word FROM blocked_words b,
        (SELECT visible_text(p_text) || E'\n' || visible_text(regexp_replace(p_text, '<', ' <', 'g')) AS said) t
    WHERE t.said ~* ('\m' || regexp_replace(regexp_replace(b.word, '([^[:alnum:] ])', '\\\1', 'g'), ' +', '\\s+', 'g') || '\M')
    ORDER BY length(b.word) DESC, b.word LIMIT 1
$$;

-- A link out of PowerBase: a full address, www., or a plain "example.com".
-- An email address is not a link. PowerBase's own addresses are in site_settings.
INSERT INTO public.site_settings (key, value) VALUES ('own_hosts', 'localhost,127.0.0.1') ON CONFLICT (key) DO NOTHING;
CREATE FUNCTION private.has_external_link(p_text text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT EXISTS (SELECT FROM (
            SELECT m[1] AS host FROM regexp_matches(lower(p_text), 'https?://([^/[:space:]"''<>?#:]+)', 'g') m
            UNION ALL SELECT m[1] FROM regexp_matches(lower(p_text), '(?<!:)//([a-z0-9-]+\.[a-z0-9.-]+)', 'g') m
            UNION ALL SELECT m[1] FROM regexp_matches(lower(visible_text(regexp_replace(p_text, '<', ' <', 'g'))),
                '(?<![@[:alnum:]_./-])((?:www\.[a-z0-9-]+\.[a-z]{2,}|(?:[a-z0-9-]+\.)+(?:com|net|org|io|co|biz|shop|store|app|link|site|online|ly|info)))(?![[:alnum:]_@])', 'g') m) found
        WHERE NOT EXISTS (SELECT FROM site_settings s, unnest(string_to_array(replace(s.value, ' ', ''), ',')) own
            WHERE s.key = 'own_hosts' AND own <> '' AND (host = lower(own) OR host LIKE '%.' || lower(own))))
$$;

-- "Links are earned" (document 17). Posts: badge holders and admins. Comments
-- follow the same rule, otherwise the link just moves one line down; a manager
-- may link inside their own classroom or league. Chat is free: it is private.
CREATE FUNCTION public.check_written_text() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE said text; before text; bad text; place uuid; writer uuid; facts jsonb := to_jsonb(NEW);
BEGIN
    said := concat_ws(E'\n', facts ->> 'title', NEW.content);
    IF TG_OP = 'UPDATE' THEN before := concat_ws(E'\n', to_jsonb(OLD) ->> 'title', OLD.content); END IF;
    IF said IS NOT DISTINCT FROM before THEN RETURN NEW; END IF;
    bad := private.find_blocked_word(said);
    IF bad IS NOT NULL THEN RAISE EXCEPTION 'Please leave out "%". That word is not allowed here.', bad; END IF;
    IF TG_TABLE_NAME = 'messages' OR NOT private.has_external_link(said) THEN RETURN NEW; END IF;
    writer := (facts ->> 'author_id')::uuid;
    place := CASE TG_TABLE_NAME WHEN 'posts' THEN (facts ->> 'group_id')::uuid
        ELSE coalesce((SELECT group_id FROM posts WHERE id = (facts ->> 'post_id')::uuid), (SELECT group_id FROM recordings WHERE id = (facts ->> 'recording_id')::uuid)) END;
    IF can_have_website(writer) OR EXISTS (SELECT FROM group_members WHERE group_id = place AND user_id = writer AND role IN ('admin', 'moderator')) THEN RETURN NEW; END IF;
    RAISE EXCEPTION 'Links are for badge holders and admins. Take the link out to send this.';
END $$;
REVOKE ALL ON FUNCTION public.check_written_text() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER check_written_text BEFORE INSERT OR UPDATE OF title, content ON public.posts FOR EACH ROW EXECUTE FUNCTION public.check_written_text();
CREATE TRIGGER check_written_text BEFORE INSERT OR UPDATE OF content ON public.comments FOR EACH ROW EXECUTE FUNCTION public.check_written_text();
CREATE TRIGGER check_written_text BEFORE INSERT OR UPDATE OF content ON public.messages FOR EACH ROW EXECUTE FUNCTION public.check_written_text();

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA private TO authenticated, service_role;
GRANT ALL ON public.content_reports, public.moderation_log, public.blocked_words TO service_role;
