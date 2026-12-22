-- P8, part 2: who sees what. Blocking, hidden posts and comments, and a read
-- rule that is worked out once per query instead of once per row.
--
-- How it works:
--  * The schema `private` is not part of the API. Its functions answer
--    questions about the signed-in member ("which groups may I read", "who is
--    hidden from me"). A policy calls them as (SELECT private.x()), so they run
--    once per query. A member cannot call them, and so cannot ask who blocked them.
--  * A block works in both directions and lives in one place:
--    private.blocked_pair() for functions, private.hidden_members() for policies.
--  * A comment, a reaction and a photo are visible when their post is. They ask
--    the post's own policy, so a rule added to posts reaches all of them.

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

-- 1. Blocks ------------------------------------------------------------------
CREATE TABLE public.member_blocks (
    blocker_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    blocked_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (blocker_id, blocked_id),
    CHECK (blocker_id <> blocked_id)
);
CREATE INDEX member_blocks_blocked ON public.member_blocks (blocked_id);
ALTER TABLE public.member_blocks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.member_blocks FROM anon, authenticated;
GRANT SELECT ON public.member_blocks TO authenticated;
-- Only the member who blocked. The other side must not learn about it.
CREATE POLICY "Members read their own blocks" ON public.member_blocks FOR SELECT TO authenticated USING (blocker_id = (SELECT auth.uid()));
CREATE POLICY "Require active MFA-valid session" ON public.member_blocks AS RESTRICTIVE FOR ALL TO authenticated
    USING ((SELECT is_session_allowed())) WITH CHECK ((SELECT is_session_allowed()));

CREATE FUNCTION private.is_staff(p_user uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT EXISTS (SELECT FROM profiles WHERE id = p_user AND role IN ('moderator', 'admin', 'superadmin'))
$$;
-- A block never comes between a member and the people who look after the place:
-- PowerBase admins and moderators, and the managers of a league or classroom
-- they are both in. Otherwise a block would be a way to hide from moderation.
CREATE FUNCTION private.cannot_block(p_one uuid, p_other uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT private.is_staff(p_one) OR private.is_staff(p_other) OR EXISTS (
        SELECT FROM group_members a JOIN group_members b ON b.group_id = a.group_id AND b.user_id = p_other
        WHERE a.user_id = p_one AND (a.role IN ('admin', 'moderator') OR b.role IN ('admin', 'moderator')))
$$;
CREATE FUNCTION private.blocked_pair(p_one uuid, p_other uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT EXISTS (SELECT FROM member_blocks WHERE (blocker_id, blocked_id) IN ((p_one, p_other), (p_other, p_one)))
        AND NOT private.cannot_block(p_one, p_other)
$$;
-- Everyone the signed-in member does not see, in either direction.
CREATE FUNCTION private.hidden_members() RETURNS uuid[]
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT coalesce(array_agg(other), '{}') FROM (
        SELECT blocked_id AS other FROM member_blocks WHERE blocker_id = auth.uid()
        UNION SELECT blocker_id FROM member_blocks WHERE blocked_id = auth.uid()) pair
    WHERE NOT private.cannot_block(auth.uid(), other)
$$;
-- The same answer as can_access_group() OR is_platform_admin(), for all groups at once.
CREATE FUNCTION private.readable_groups() RETURNS uuid[]
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT coalesce(array_agg(g.id), '{}')
    FROM (SELECT auth.uid() AS id, is_platform_admin(auth.uid()) AS admin, has_premium_access(auth.uid())
            OR EXISTS (SELECT FROM site_settings WHERE key = 'feature_payments' AND value = 'disabled') AS premium
          WHERE auth.uid() IS NOT NULL AND is_session_allowed()) me
    CROSS JOIN groups g
    WHERE me.admin OR ((NOT g.is_private OR EXISTS (SELECT FROM group_members m WHERE m.group_id = g.id AND m.user_id = me.id))
        AND (NOT g.is_premium OR me.premium))
$$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA private TO authenticated, service_role;

-- Directory, profiles, photos, saved contacts and requests all ask this one.
CREATE OR REPLACE FUNCTION public.can_view_member(p_viewer uuid, p_member uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT p_viewer IS NOT NULL AND EXISTS (SELECT FROM profiles p WHERE p.id = p_member AND p.member_status = 'approved'
        AND NOT (coalesce(p.is_banned, false) AND (p.ban_expires_at IS NULL OR p.ban_expires_at > now())))
        AND NOT private.blocked_pair(p_viewer, p_member)
$$;

-- 2. New columns -------------------------------------------------------------
ALTER TABLE public.posts ADD COLUMN hidden_at timestamptz;
ALTER TABLE public.comments ADD COLUMN hidden_at timestamptz;
-- Who caused an alert, and which post, comment, message or event it is about.
-- Needed to take alerts back after a block, a hidden comment or a deleted account.
ALTER TABLE public.notifications
    ADD COLUMN actor_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
    ADD COLUMN source_id uuid;
CREATE INDEX notifications_actor ON public.notifications (actor_id) WHERE actor_id IS NOT NULL;
CREATE INDEX notifications_source ON public.notifications (source_id) WHERE source_id IS NOT NULL;
CREATE INDEX notifications_mine ON public.notifications (user_id, created_at DESC);
UPDATE public.notifications n SET actor_id = p.id FROM public.profiles p
    WHERE (n.type = 'new_message' AND n.link = '/messages/' || p.id) OR (n.type = 'new_follower' AND n.link = '/profile/' || p.username);
UPDATE public.notifications n SET actor_id = c.author_id, source_id = c.id FROM public.comments c
    WHERE n.type IN ('new_comment', 'comment_reply', 'mention') AND n.created_at = c.created_at AND n.link = '/post/' || c.post_id;
UPDATE public.notifications n SET actor_id = r.user_id, source_id = r.reactable_id FROM public.reactions r
    WHERE n.type = 'new_reaction' AND n.created_at = r.created_at;

-- 3. The read rules ----------------------------------------------------------
CREATE INDEX posts_newest ON public.posts (created_at DESC, id DESC);
CREATE INDEX posts_group_newest ON public.posts (group_id, created_at DESC, id DESC);
CREATE INDEX comments_post_newest ON public.comments (post_id, created_at);
CREATE INDEX comments_recording_newest ON public.comments (recording_id, created_at) WHERE recording_id IS NOT NULL;

-- Every table has the same session check. (SELECT ...) makes it run once per query.
DO $$
DECLARE p record;
BEGIN
    FOR p IN SELECT schemaname, tablename, policyname, with_check FROM pg_policies
        WHERE schemaname = 'public' AND permissive = 'RESTRICTIVE' AND qual = 'is_session_allowed()' LOOP
        EXECUTE format('ALTER POLICY %I ON %I.%I USING ((SELECT is_session_allowed()))%s', p.policyname, p.schemaname, p.tablename,
            CASE WHEN p.with_check = 'is_session_allowed()' THEN ' WITH CHECK ((SELECT is_session_allowed()))' ELSE '' END);
    END LOOP;
END $$;

DROP POLICY "Posts viewable by entitled members" ON public.posts;
CREATE POLICY "Posts viewable by entitled members" ON public.posts FOR SELECT TO authenticated
    USING (group_id = ANY ((SELECT private.readable_groups())::uuid[]));
CREATE POLICY "Hidden and blocked posts stay out of sight" ON public.posts AS RESTRICTIVE FOR SELECT TO authenticated
    USING (author_id = (SELECT auth.uid()) OR (SELECT is_platform_admin(auth.uid()))
        OR (hidden_at IS NULL AND author_id <> ALL ((SELECT private.hidden_members())::uuid[])));

DROP POLICY "Comments viewable based on post visibility" ON public.comments;
CREATE POLICY "Comments viewable based on post visibility" ON public.comments FOR SELECT TO authenticated
    USING (post_id IS NOT NULL AND EXISTS (SELECT FROM posts p WHERE p.id = comments.post_id));
DROP POLICY "Entitled users can view recording comments" ON public.comments;
CREATE POLICY "Entitled users can view recording comments" ON public.comments FOR SELECT TO authenticated
    USING (recording_id IS NOT NULL AND EXISTS (SELECT FROM recordings r
        WHERE r.id = comments.recording_id AND r.group_id = ANY ((SELECT private.readable_groups())::uuid[])));
CREATE POLICY "Hidden and blocked comments stay out of sight" ON public.comments AS RESTRICTIVE FOR SELECT TO authenticated
    USING (author_id = (SELECT auth.uid()) OR (SELECT is_platform_admin(auth.uid()))
        OR (hidden_at IS NULL AND author_id <> ALL ((SELECT private.hidden_members())::uuid[])));

DROP POLICY "Assets viewable through authorized parents" ON public.assets;
CREATE POLICY "Assets viewable through authorized parents" ON public.assets FOR SELECT TO authenticated USING (
    uploaded_by = (SELECT auth.uid())
    OR (post_id IS NOT NULL AND EXISTS (SELECT FROM posts p WHERE p.id = assets.post_id))
    OR (message_id IS NOT NULL AND EXISTS (SELECT FROM messages m WHERE m.id = assets.message_id))
    OR EXISTS (SELECT FROM group_assets ga WHERE ga.asset_id = assets.id AND ga.group_id = ANY ((SELECT private.readable_groups())::uuid[])));

-- Reactions and votes were readable and writable for any id, also in a private
-- classroom. Now they follow the post or comment they belong to.
DROP POLICY "Reactions viewable based on content visibility" ON public.reactions;
CREATE POLICY "Reactions viewable based on content visibility" ON public.reactions FOR SELECT TO authenticated USING (
    user_id <> ALL ((SELECT private.hidden_members())::uuid[]) AND CASE reactable_type
        WHEN 'post' THEN EXISTS (SELECT FROM posts p WHERE p.id = reactions.reactable_id)
        WHEN 'comment' THEN EXISTS (SELECT FROM comments c WHERE c.id = reactions.reactable_id) ELSE true END);
CREATE POLICY "React only to what you can read" ON public.reactions AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (CASE reactable_type
        WHEN 'post' THEN EXISTS (SELECT FROM posts p WHERE p.id = reactions.reactable_id)
        WHEN 'comment' THEN EXISTS (SELECT FROM comments c WHERE c.id = reactions.reactable_id) ELSE true END);
DROP POLICY "Comment votes are viewable by everyone" ON public.comment_votes;
CREATE POLICY "Comment votes follow their comment" ON public.comment_votes FOR SELECT TO authenticated
    USING (user_id <> ALL ((SELECT private.hidden_members())::uuid[]) AND EXISTS (SELECT FROM comments c WHERE c.id = comment_votes.comment_id));
CREATE POLICY "Vote only on what you can read" ON public.comment_votes AS RESTRICTIVE FOR INSERT TO authenticated
    WITH CHECK (EXISTS (SELECT FROM comments c WHERE c.id = comment_votes.comment_id));
-- These two wrote with the owner's rights. As the caller they obey the rules above.
ALTER FUNCTION public.toggle_reaction(uuid, text, uuid, text) SECURITY INVOKER;
ALTER FUNCTION public.toggle_comment_vote(uuid, uuid, text) SECURITY INVOKER;
-- Search reads posts and profiles, so it can simply read them as the member.
ALTER FUNCTION public.search_posts(text, uuid) SECURITY INVOKER;
ALTER FUNCTION public.search_users(text) SECURITY INVOKER;

DROP POLICY "Follows are viewable by everyone" ON public.follows;
CREATE POLICY "Follows are viewable by members" ON public.follows FOR SELECT TO authenticated
    USING (follower_id <> ALL ((SELECT private.hidden_members())::uuid[]) AND following_id <> ALL ((SELECT private.hidden_members())::uuid[]));
CREATE POLICY "Follow only members you can see" ON public.follows AS RESTRICTIVE FOR INSERT TO authenticated
    WITH CHECK (EXISTS (SELECT FROM profiles p WHERE p.id = follows.following_id AND p.member_status = 'approved'));

CREATE POLICY "Blocked members stay out of sight" ON public.group_members AS RESTRICTIVE FOR SELECT TO authenticated
    USING (user_id <> ALL ((SELECT private.hidden_members())::uuid[]));
CREATE POLICY "Blocked members stay out of sight" ON public.event_attendees AS RESTRICTIVE FOR SELECT TO authenticated
    USING (user_id <> ALL ((SELECT private.hidden_members())::uuid[]));
CREATE POLICY "Blocked members stay out of sight" ON public.saved_contacts AS RESTRICTIVE FOR SELECT TO authenticated
    USING (contact_id <> ALL ((SELECT private.hidden_members())::uuid[]));
-- Roost screens that are switched off in v1. The rule is there if they come back.
DO $$
DECLARE t record;
BEGIN
    FOR t IN SELECT * FROM (VALUES ('showcases', 'author_id'), ('showcase_reviews', 'author_id'), ('feature_requests', 'author_id'),
        ('feature_request_comments', 'author_id'), ('live_session_messages', 'user_id'), ('live_session_rsvps', 'user_id')) AS x(name, col) LOOP
        EXECUTE format('CREATE POLICY "Blocked members stay out of sight" ON public.%I AS RESTRICTIVE FOR SELECT TO authenticated
            USING (%I <> ALL ((SELECT private.hidden_members())::uuid[]))', t.name, t.col);
    END LOOP;
END $$;

-- 4. The former member -------------------------------------------------------
-- Posts and comments of a deleted account move to this one account (part 5).
-- Nobody can sign in with it, and it is not a member: not in the directory, the
-- search, a league or a chat. Its name is readable, because posts show it.
CREATE FUNCTION private.former_member() RETURNS uuid
LANGUAGE sql IMMUTABLE SET search_path = public, pg_temp AS $$ SELECT '00000000-0000-4000-8000-00000000dead'::uuid $$;
REVOKE ALL ON FUNCTION private.former_member() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.former_member() TO authenticated, service_role;
INSERT INTO auth.users (id, instance_id, aud, role, encrypted_password, raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    banned_until, confirmation_token, recovery_token, email_change_token_new, email_change)
VALUES (private.former_member(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', '', '{}',
    '{"username":"former_member","display_name":"Former member"}', now(), now(), '9999-01-01', '', '', '', '');
UPDATE public.profiles SET member_status = 'declined' WHERE id = private.former_member();

ALTER POLICY "Require active MFA-valid session" ON public.profiles USING (
    (id = (SELECT auth.uid()) AND (NOT coalesce(two_factor_enabled, false) OR (SELECT auth.jwt() ->> 'aal') = 'aal2'))
    OR ((SELECT is_session_allowed())
        AND (member_status = 'approved' OR role IN ('admin', 'superadmin', 'moderator') OR id = '00000000-0000-4000-8000-00000000dead' OR (SELECT is_platform_admin(auth.uid())))
        AND id <> ALL ((SELECT private.hidden_members())::uuid[])))
    WITH CHECK ((SELECT is_session_allowed()));

-- 5. Chat --------------------------------------------------------------------
-- After a block the old conversation is out of sight for both, and comes back
-- after unblocking. Neither side can write.
ALTER POLICY "Only active members chat" ON public.messages
    USING ((SELECT is_session_allowed()) AND (SELECT auth.uid()) IN (sender_id, recipient_id)
        AND sender_id <> ALL ((SELECT private.hidden_members())::uuid[]) AND recipient_id <> ALL ((SELECT private.hidden_members())::uuid[]))
    WITH CHECK ((SELECT is_session_allowed()) AND sender_id <> ALL ((SELECT private.hidden_members())::uuid[])
        AND EXISTS (SELECT FROM profiles p WHERE p.id = messages.recipient_id AND p.member_status = 'approved'
            AND NOT (p.is_banned AND (p.ban_expires_at IS NULL OR p.ban_expires_at > now()))));

-- 6. What a member may write -------------------------------------------------
-- Before this, a member could pin their own post through the API, and a league
-- manager could rewrite someone else's words.
CREATE OR REPLACE FUNCTION public.guard_post_facts() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE manages boolean; changed boolean;
BEGIN
    IF current_user NOT IN ('authenticated','anon') THEN RETURN NEW; END IF;
    manages := is_platform_admin(auth.uid()) OR is_group_admin_or_mod(NEW.group_id, auth.uid());
    IF TG_OP = 'INSERT' THEN
        NEW.created_at := now(); NEW.updated_at := now();
        NEW.is_welcome := false; NEW.is_edited := false; NEW.hidden_at := NULL;
        NEW.is_pinned := coalesce(NEW.is_pinned, false) AND manages;
        RETURN NEW;
    END IF;
    NEW.created_at := OLD.created_at;
    changed := (NEW.title, NEW.content, NEW.category_id) IS DISTINCT FROM (OLD.title, OLD.content, OLD.category_id);
    IF NEW.id IS DISTINCT FROM OLD.id THEN RAISE EXCEPTION 'A post keeps its address'; END IF;
    IF NEW.is_welcome IS DISTINCT FROM OLD.is_welcome THEN RAISE EXCEPTION 'Only PowerBase admins choose the welcome post'; END IF;
    IF NEW.hidden_at IS DISTINCT FROM OLD.hidden_at THEN RAISE EXCEPTION 'Only PowerBase admins hide a post'; END IF;
    IF coalesce(NEW.is_pinned, false) <> coalesce(OLD.is_pinned, false) AND NOT manages THEN RAISE EXCEPTION 'Only admins pin a post'; END IF;
    IF changed AND OLD.author_id <> auth.uid() THEN RAISE EXCEPTION 'Only the writer can edit a post'; END IF;
    IF changed AND OLD.hidden_at IS NOT NULL THEN RAISE EXCEPTION 'This post is hidden, so it cannot be edited'; END IF;
    NEW.is_edited := coalesce(OLD.is_edited, false) OR changed;
    RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.guard_comment_facts() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
    IF current_user NOT IN ('authenticated','anon') THEN RETURN NEW; END IF;
    IF TG_OP = 'INSERT' THEN
        NEW.created_at := now(); NEW.updated_at := now(); NEW.is_edited := false; NEW.hidden_at := NULL;
        RETURN NEW;
    END IF;
    NEW.created_at := OLD.created_at;
    IF (NEW.id, NEW.post_id, NEW.recording_id, NEW.author_id, NEW.parent_comment_id)
        IS DISTINCT FROM (OLD.id, OLD.post_id, OLD.recording_id, OLD.author_id, OLD.parent_comment_id) THEN
        RAISE EXCEPTION 'A comment stays where it was written';
    END IF;
    IF NEW.hidden_at IS DISTINCT FROM OLD.hidden_at THEN RAISE EXCEPTION 'Only PowerBase admins hide a comment'; END IF;
    IF NEW.content IS DISTINCT FROM OLD.content AND OLD.hidden_at IS NOT NULL THEN RAISE EXCEPTION 'This comment is hidden, so it cannot be edited'; END IF;
    NEW.is_edited := coalesce(OLD.is_edited, false) OR NEW.content IS DISTINCT FROM OLD.content;
    RETURN NEW;
END $$;
-- A member marks an alert as read, and changes nothing else in it.
REVOKE INSERT, UPDATE ON public.notifications FROM authenticated, anon;
GRANT UPDATE (is_read) ON public.notifications TO authenticated;

-- 7. Functions that answered without looking at blocks -----------------------
CREATE OR REPLACE FUNCTION public.trade_badge_holder(p_league uuid, p_trade uuid) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT b.user_id FROM trade_badges b
    WHERE b.group_id = p_league AND b.trade_id = p_trade AND b.removed_at IS NULL
      AND is_session_allowed() AND can_view_member(coalesce(auth.uid(), b.user_id), b.user_id)
$$;
-- Two lines in long functions of other phases. The rest stays exactly as it is.
DO $$
DECLARE body text; changed text;
BEGIN
    body := pg_get_functiondef('public.request_for_buyer(uuid,uuid)'::regprocedure);
    changed := replace(body, '(SELECT display_name FROM profiles WHERE id = r.connected_with)',
        '(SELECT display_name FROM profiles WHERE id = r.connected_with AND (id = p_viewer OR can_view_member(p_viewer, id)))');
    IF changed = body THEN RAISE EXCEPTION 'request_for_buyer() has changed; check connected_with'; END IF;
    EXECUTE changed;
    body := pg_get_functiondef('public.my_game()'::regprocedure);
    changed := replace(body, 'WHERE p.is_welcome AND p.author_id <> me.id',
        'WHERE p.is_welcome AND p.hidden_at IS NULL AND NOT private.blocked_pair(me.id, p.author_id) AND p.author_id <> me.id');
    IF changed = body THEN RAISE EXCEPTION 'my_game() has changed; check welcome_post'; END IF;
    EXECUTE changed;
    -- The former member is not a member.
    IF to_regprocedure('public.get_admin_stats()') IS NOT NULL THEN
        body := pg_get_functiondef('public.get_admin_stats()'::regprocedure);
        EXECUTE replace(body, 'FROM profiles WHERE ', 'FROM profiles WHERE id <> private.former_member() AND ');
    END IF;
END $$;

-- 8. Block, unblock, and the list in Settings --------------------------------
CREATE FUNCTION public.block_member(p_member uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE actor uuid := auth.uid();
BEGIN
    IF actor IS NULL OR NOT is_session_allowed() THEN RAISE EXCEPTION 'Sign in to continue'; END IF;
    IF p_member = actor THEN RAISE EXCEPTION 'You cannot block yourself'; END IF;
    IF NOT EXISTS (SELECT FROM profiles WHERE id = p_member AND member_status = 'approved') THEN RAISE EXCEPTION 'This member is not available'; END IF;
    IF private.cannot_block(actor, p_member) THEN
        RAISE EXCEPTION 'Admins and moderators cannot be blocked. You can report them instead';
    END IF;
    INSERT INTO member_blocks (blocker_id, blocked_id) VALUES (actor, p_member) ON CONFLICT DO NOTHING;
    DELETE FROM follows WHERE (follower_id, following_id) IN ((actor, p_member), (p_member, actor));
    -- Alerts from each other, also about requests between the two. The delete reaches waiting pushes and emails.
    DELETE FROM notifications n WHERE (n.user_id, n.actor_id) IN ((actor, p_member), (p_member, actor))
        OR (n.user_id IN (actor, p_member) AND n.type IN ('request_routed', 'request_open') AND n.link IN (
            SELECT '/requests/' || r.id FROM service_requests r WHERE r.buyer_id IN (actor, p_member) AND r.buyer_id <> n.user_id));
    -- A request waiting for a holder who is now out of sight opens to everyone.
    PERFORM release_requests();
END $$;
CREATE FUNCTION public.unblock_member(p_member uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
    DELETE FROM member_blocks WHERE blocker_id = auth.uid() AND blocked_id = p_member AND is_session_allowed()
$$;
-- Profiles of blocked members are out of sight, so the list brings their names itself.
CREATE FUNCTION public.my_blocked_members()
RETURNS TABLE (user_id uuid, username text, display_name text, avatar_url text, blocked_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT p.id, p.username, p.display_name, p.avatar_url, b.created_at FROM member_blocks b JOIN profiles p ON p.id = b.blocked_id
    WHERE b.blocker_id = auth.uid() AND is_session_allowed() ORDER BY b.created_at DESC
$$;
REVOKE ALL ON FUNCTION public.block_member(uuid), public.unblock_member(uuid), public.my_blocked_members() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.block_member(uuid), public.unblock_member(uuid), public.my_blocked_members() TO authenticated;
GRANT ALL ON public.member_blocks TO service_role;
