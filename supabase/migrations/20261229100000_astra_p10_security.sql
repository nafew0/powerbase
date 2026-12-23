-- P10: what the security review found in the database (docs/handoff/P10-security-astra.md).
-- Each part names what was possible before it. Tests: supabase/tests/p10_*.sql.

-- 1. An account belongs to whoever proves the address ------------------------------
-- Anyone could register someone else's address with a password of their own. The
-- account waits unconfirmed. When the real owner joined later with an emailed code,
-- it was confirmed with the stranger's password still on it. A password set before
-- the address was proven is now dropped at that moment. An account made by the server
-- (no confirmation email) keeps its password. Roost's password sign-up
-- (VITE_FEATURE_PASSWORD_AUTH) needs the site setting feature_password_signup = 'enabled'.
CREATE FUNCTION private.drop_unproven_password() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    IF NOT EXISTS (SELECT FROM site_settings WHERE key = 'feature_password_signup' AND value = 'enabled') THEN
        NEW.encrypted_password := '';
    END IF;
    RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.drop_unproven_password() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER drop_unproven_password BEFORE UPDATE ON auth.users FOR EACH ROW
    WHEN (OLD.email_confirmed_at IS NULL AND NEW.email_confirmed_at IS NOT NULL AND OLD.confirmation_sent_at IS NOT NULL AND coalesce(NEW.encrypted_password, '') <> '')
    EXECUTE FUNCTION private.drop_unproven_password();

-- After a password reset the server ends every session of that account, so whoever
-- was signed in with the old password is out.
CREATE FUNCTION public.end_sessions(p_user uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
    DELETE FROM auth.sessions WHERE user_id = p_user
$$;
REVOKE ALL ON FUNCTION public.end_sessions(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.end_sessions(uuid) TO service_role;

-- The second step counted only after the server had copied it to the profile. The
-- factor itself decides now, also about the member's own row, so the app asks for it.
CREATE FUNCTION private.second_step_missing() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT coalesce(auth.jwt()->>'aal', 'aal1') <> 'aal2' AND (
        EXISTS (SELECT FROM profiles WHERE id = auth.uid() AND two_factor_enabled)
        OR EXISTS (SELECT FROM auth.mfa_factors WHERE user_id = auth.uid() AND status = 'verified'))
$$;
CREATE OR REPLACE FUNCTION public.onboarding_allowed() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT EXISTS (SELECT FROM profiles p WHERE p.id=auth.uid()
        AND NOT (p.is_banned AND (p.ban_expires_at IS NULL OR p.ban_expires_at>now())))
        AND NOT private.second_step_missing()
$$;
DO $$
DECLARE rule text := (SELECT pg_get_expr(polqual, polrelid) FROM pg_policy WHERE polrelid = 'public.profiles'::regclass AND polname = 'Require active MFA-valid session'); changed text;
BEGIN
    changed := replace(rule, '((NOT COALESCE(two_factor_enabled, false)) OR (( SELECT (auth.jwt() ->> ''aal''::text)) = ''aal2''::text))', '(NOT (SELECT private.second_step_missing()))');
    IF changed = rule THEN RAISE EXCEPTION 'The rule for profiles has changed'; END IF;
    EXECUTE format('ALTER POLICY "Require active MFA-valid session" ON public.profiles USING (%s)', changed);
END $$;

-- 2. Names and pictures ------------------------------------------------------------
-- A name could be a megabyte long, and a picture any address on the internet, which
-- then learned who looked at the page. Sign-up data comes from the visitor too.
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE picture text := NEW.raw_user_meta_data->>'avatar_url';
BEGIN
    INSERT INTO profiles (id, username, display_name, avatar_url)
    VALUES (NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'username', 'user_' || substr(NEW.id::text, 1, 8)),
        COALESCE(NULLIF(btrim(left(btrim(NEW.raw_user_meta_data->>'display_name'), 80)), ''), 'New User'),
        CASE WHEN length(picture) <= 2048 AND picture ~ '^https?://[^/]+/api/upload/public/[A-Za-z0-9_-]+$' THEN picture END);
    RETURN NEW;
END $$;
UPDATE public.profiles SET display_name = coalesce(nullif(btrim(left(btrim(display_name), 80)), ''), 'New User')
    WHERE char_length(display_name) > 80 OR btrim(display_name) = '';
UPDATE public.profiles SET avatar_url = NULL WHERE avatar_url !~ '^https?://[^/]+/api/upload/public/[A-Za-z0-9_-]+$' OR length(avatar_url) > 2048;
UPDATE public.profiles SET cover_url = NULL WHERE cover_url !~ '^https?://[^/]+/api/upload/public/[A-Za-z0-9_-]+$' OR length(cover_url) > 2048;
ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_display_name_length CHECK (char_length(display_name) <= 80 AND btrim(display_name) <> ''),
    ADD CONSTRAINT profiles_pictures_are_uploads CHECK (
        (avatar_url IS NULL OR (length(avatar_url) <= 2048 AND avatar_url ~ '^https?://[^/]+/api/upload/public/[A-Za-z0-9_-]+$'))
        AND (cover_url IS NULL OR (length(cover_url) <= 2048 AND cover_url ~ '^https?://[^/]+/api/upload/public/[A-Za-z0-9_-]+$')));

-- A file entry named its own storage key but could show any other address, such as a
-- file on a stranger's server that looks like an attachment.
DO $$
DECLARE body text := pg_get_functiondef('public.protect_asset_fields()'::regprocedure); changed text;
BEGIN
    changed := replace(body, E'            RAISE EXCEPTION ''Invalid storage object ownership'';\n        END IF;\n',
        E'            RAISE EXCEPTION ''Invalid storage object ownership'';\n        END IF;\n'
        || E'        IF NEW.file_url IS DISTINCT FROM ''private:'' || NEW.storage_key\n'
        || E'            AND NOT (NEW.file_url ~ ''^https?://[^/]+/api/upload/public/[A-Za-z0-9_-]+$'' AND NEW.file_url LIKE ''%/'' || private.public_key(NEW.storage_key)) THEN\n'
        || E'            RAISE EXCEPTION ''A file is shown from its own storage'';\n        END IF;\n');
    IF changed = body THEN RAISE EXCEPTION 'protect_asset_fields() has changed; check file_url'; END IF;
    EXECUTE changed;
END $$;
-- The last part of a public picture's address: its storage key in base64url.
CREATE FUNCTION private.public_key(p_key text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = public, pg_temp AS $$
    SELECT rtrim(translate(replace(encode(convert_to(p_key, 'UTF8'), 'base64'), E'\n', ''), '+/', '-_'), '=')
$$;
REVOKE ALL ON FUNCTION private.public_key(text) FROM PUBLIC, anon, authenticated;

-- 3. Removals ------------------------------------------------------------------------
-- Who removed a member, and when, could be read by every member. It joins the reason
-- in the closed table. An admin could also remove the owner by changing the row
-- directly; ban_user() already refused that.
ALTER TABLE private.ban_reasons ALTER COLUMN reason DROP NOT NULL,
    ADD COLUMN banned_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
    ADD COLUMN banned_at timestamptz;
CREATE INDEX ban_reasons_by ON private.ban_reasons (banned_by) WHERE banned_by IS NOT NULL;
CREATE OR REPLACE FUNCTION private.move_ban_reason() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    IF NEW.is_banned THEN
        INSERT INTO private.ban_reasons AS b (user_id, reason, banned_by, banned_at)
        VALUES (NEW.id, CASE WHEN btrim(coalesce(NEW.ban_reason, '')) <> '' THEN NEW.ban_reason END, NEW.banned_by, NEW.banned_at)
        ON CONFLICT (user_id) DO UPDATE SET reason = coalesce(excluded.reason, b.reason),
            banned_by = coalesce(excluded.banned_by, b.banned_by), banned_at = coalesce(excluded.banned_at, b.banned_at);
    ELSE
        DELETE FROM private.ban_reasons WHERE user_id = NEW.id;
    END IF;
    NEW.ban_reason := NULL; NEW.banned_by := NULL; NEW.banned_at := NULL;
    RETURN NEW;
END $$;
DROP TRIGGER zz_move_ban_reason ON public.profiles;
CREATE TRIGGER zz_move_ban_reason BEFORE UPDATE ON public.profiles FOR EACH ROW
    WHEN (NEW.ban_reason IS NOT NULL OR NEW.banned_by IS NOT NULL OR NEW.banned_at IS NOT NULL OR OLD.is_banned IS DISTINCT FROM NEW.is_banned)
    EXECUTE FUNCTION private.move_ban_reason();
UPDATE public.profiles SET banned_at = banned_at WHERE banned_by IS NOT NULL OR banned_at IS NOT NULL;
DO $$
DECLARE body text; changed text;
BEGIN
    body := pg_get_functiondef('public.log_removal()'::regprocedure);
    changed := replace(body, 'coalesce(auth.uid(), NEW.banned_by)', 'coalesce(auth.uid(), (SELECT banned_by FROM private.ban_reasons WHERE user_id = NEW.id))');
    IF changed = body THEN RAISE EXCEPTION 'log_removal() has changed; check banned_by'; END IF;
    EXECUTE changed;
    body := pg_get_functiondef('public.delete_member_account(uuid)'::regprocedure);
    changed := replace(replace(body, 'coalesce(person.banned_at, now())', 'coalesce((SELECT banned_at FROM private.ban_reasons WHERE user_id = p_user), now())'),
        'UPDATE profiles SET banned_by = NULL WHERE banned_by = p_user;', 'UPDATE private.ban_reasons SET banned_by = NULL WHERE banned_by = p_user;');
    IF changed = body OR changed LIKE '%person.banned_at%' OR changed LIKE '%UPDATE profiles SET banned_by%' THEN RAISE EXCEPTION 'delete_member_account() has changed; check banned_by'; END IF;
    EXECUTE changed;
    body := pg_get_functiondef('public.protect_profile_sensitive_columns()'::regprocedure);
    changed := replace(body, E'        RAISE EXCEPTION ''Only admins can modify ban status'';\n    END IF;\n',
        E'        RAISE EXCEPTION ''Only admins can modify ban status'';\n    END IF;\n'
        || E'    IF OLD.role = ''superadmin'' AND actor_role <> ''superadmin'' AND NEW.is_banned AND NOT coalesce(OLD.is_banned, false) THEN\n'
        || E'        RAISE EXCEPTION ''Cannot ban a superadmin'';\n    END IF;\n');
    IF changed = body THEN RAISE EXCEPTION 'protect_profile_sensitive_columns() has changed'; END IF;
    EXECUTE changed;
END $$;

-- 4. Requests ------------------------------------------------------------------------
-- The raw row still held the id of the member a buyer had connected with, also after
-- a block. The app reads requests through functions, which leave blocked members out.
REVOKE SELECT ON public.service_requests FROM authenticated;
GRANT SELECT (id, buyer_id, group_id, trade_id, market_id, details, status, created_at, opens_at, closes_at, announced_at,
    closed_at, close_reason, first_interest_at, connected_at) ON public.service_requests TO authenticated;

-- 5. Comments, chat and leagues --------------------------------------------------------
-- A comment could be written under a lesson of a private classroom by someone outside
-- it, or under a readable post and such a lesson at once.
CREATE POLICY "Comment only on readable lessons" ON public.comments AS RESTRICTIVE FOR INSERT TO authenticated
    WITH CHECK (recording_id IS NULL OR (post_id IS NULL AND EXISTS (SELECT FROM recordings r WHERE r.id = recording_id)));
DO $$
DECLARE body text := pg_get_functiondef('public.guard_comment_facts()'::regprocedure); changed text;
BEGIN
    changed := replace(body, E'NEW.hidden_at := NULL;\n        RETURN NEW;', E'NEW.hidden_at := NULL;\n'
        || E'        IF NEW.parent_comment_id IS NOT NULL AND NOT EXISTS (SELECT FROM comments c WHERE c.id = NEW.parent_comment_id\n'
        || E'            AND (c.post_id, c.recording_id) IS NOT DISTINCT FROM (NEW.post_id, NEW.recording_id)) THEN\n'
        || E'            RAISE EXCEPTION ''This comment is no longer available'';\n        END IF;\n        RETURN NEW;');
    IF changed = body THEN RAISE EXCEPTION 'guard_comment_facts() has changed'; END IF;
    EXECUTE changed;
END $$;

-- The sender could date a message, or store it as already read, so the other side was
-- never told. The receiver could change its id.
CREATE FUNCTION private.guard_new_message() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
    IF current_user IN ('authenticated', 'anon') THEN NEW.created_at := now(); NEW.is_read := false; NEW.read_at := NULL; END IF;
    RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.guard_new_message() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER guard_new_message BEFORE INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION private.guard_new_message();
DO $$
DECLARE body text := pg_get_functiondef('public.protect_message_fields()'::regprocedure); changed text;
BEGIN
    changed := replace(body, 'NEW.sender_id:=OLD.sender_id;', 'NEW.id:=OLD.id; NEW.sender_id:=OLD.sender_id;');
    IF changed = body THEN RAISE EXCEPTION 'protect_message_fields() has changed'; END IF;
    EXECUTE changed;
END $$;

-- Whoever created a league or classroom could change and delete it forever, also after
-- losing the admin role.
DROP POLICY "Group creators and platform admins can update groups" ON public.groups;
DROP POLICY "Group creators and platform admins can delete groups" ON public.groups;
CREATE POLICY "Platform admins update groups" ON public.groups FOR UPDATE TO authenticated
    USING ((SELECT is_platform_admin(auth.uid()))) WITH CHECK ((SELECT is_platform_admin(auth.uid())));
CREATE POLICY "Platform admins delete groups" ON public.groups FOR DELETE TO authenticated
    USING ((SELECT is_platform_admin(auth.uid())));

-- 6. Text ------------------------------------------------------------------------------
-- The same result as before, in linear time. Every pattern that looks for a closing
-- mark now only runs on the part that has one; 10,000 characters of "<a<a<a" took
-- seconds of processor time.
CREATE OR REPLACE FUNCTION public.visible_text(p_html text) RETURNS text
LANGUAGE plpgsql IMMUTABLE STRICT PARALLEL SAFE SET search_path = public, pg_temp AS $$
DECLARE t text := p_html; low text; back text; cut integer;
BEGIN
    IF position('<' IN t) > 0 THEN
        low := lower(t);
        IF low ~ '<(script|style)' THEN
            back := reverse(low);
            cut := length(t) + 1 - least(coalesce(nullif(position(reverse('</script>') IN back), 0), length(t) + 1), coalesce(nullif(position(reverse('</style>') IN back), 0), length(t) + 1));
            t := regexp_replace(left(t, cut), '<(?:script|style)\y.*?</(?:script|style)>', '', 'gi') || substr(t, cut + 1);
        END IF;
        cut := length(t) + 1 - coalesce(nullif(position('>--' IN reverse(t)), 0), length(t) + 1);
        t := regexp_replace(left(t, cut), '<!--.*?-->', '', 'g') || substr(t, cut + 1);
        cut := length(t) + 1 - coalesce(nullif(position('>' IN reverse(t)), 0), length(t) + 1);
        t := regexp_replace(left(t, cut), '</?[a-zA-Z][^>]*>', '', 'g') || substr(t, cut + 1);
        cut := length(t) + 1 - coalesce(nullif(position('>' IN reverse(t)), 0), length(t) + 1);
        t := left(t, cut) || regexp_replace(substr(t, cut + 1), '<[a-zA-Z/!][^>]*$', '');
    END IF;
    t := regexp_replace(t, '&(nbsp|ensp|emsp|thinsp|#160|#xa0);', ' ', 'gi');
    t := regexp_replace(t, '&(zwnj|zwj|shy|ZeroWidthSpace|#820[3-7]|#x200[b-f]|#173|#xad);', '', 'gi');
    t := regexp_replace(t, '&(#[0-9]+|#x[0-9a-f]+|[a-z][a-z0-9]*);', '_', 'gi');
    t := regexp_replace(t, '[\u00AD\u034F\u061C\u115F\u1160\u180B-\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u3164\uFEFF\uFFA0]', '', 'g');
    t := regexp_replace(t, '[\s\u00A0\u2000-\u200A\u202F\u205F\u3000]+', ' ', 'g');
    RETURN btrim(t);
END $$;

-- The text was cleaned again for every blocked word.
CREATE OR REPLACE FUNCTION private.find_blocked_word(p_text text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    WITH t AS MATERIALIZED (SELECT visible_text(p_text) || E'\n' || visible_text(regexp_replace(p_text, '<', ' <', 'g')) AS said)
    SELECT b.word FROM blocked_words b, t
    WHERE t.said ~* ('\m' || regexp_replace(regexp_replace(b.word, '([^[:alnum:] ])', '\\\1', 'g'), ' +', '\\s+', 'g') || '\M')
    ORDER BY length(b.word) DESC, b.word LIMIT 1
$$;

-- "Links are for badge holders and admins" could be avoided with spellings that a
-- browser still opens. In a link tag, only a page of PowerBase, a mail address or a
-- phone number passes now; whatever else it holds counts as a link.
CREATE OR REPLACE FUNCTION private.has_external_link(p_text text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT EXISTS (SELECT FROM (
            SELECT m[1] AS host FROM regexp_matches(lower(p_text), 'https?://([^/[:space:]"''<>?#:]+)', 'g') m
            UNION ALL SELECT '@' FROM regexp_matches(lower(p_text), 'https?://[^/[:space:]"''<>?#]*@') m
            UNION ALL SELECT m[1] FROM regexp_matches(lower(p_text), '(?<!:)//([a-z0-9-]+\.[a-z0-9.-]+)', 'g') m
            UNION ALL SELECT m[1] FROM regexp_matches(lower(visible_text(regexp_replace(p_text, '<', ' <', 'g'))),
                '(?<![@[:alnum:]_./-])((?:www\.[a-z0-9-]+\.[a-z]{2,}|(?:[a-z0-9-]+\.)+(?:com|net|org|io|co|biz|shop|store|app|link|site|online|ly|info)))(?![[:alnum:]_@])', 'g') m
            UNION ALL SELECT coalesce(substring(address FROM '^https?://([a-z0-9.-]+)(?::[0-9]+)?(?:[/?#]|$)'), '@')
                FROM (SELECT btrim(m[1], '"'' ') AS address FROM regexp_matches(lower(p_text), '\yhref\s*=\s*("[^"]*"|''[^'']*''|[^[:space:]>"'']+)', 'g') m) link
                WHERE address !~ '^(#|\?|mailto:|tel:|/?$|/[^/\\&[:space:][:cntrl:]])') found
        WHERE NOT EXISTS (SELECT FROM site_settings s, unnest(string_to_array(replace(s.value, ' ', ''), ',')) own
            WHERE s.key = 'own_hosts' AND own <> '' AND (host = lower(own) OR host LIKE '%.' || lower(own))))
$$;

-- Length first. The checks above ran on whatever was sent, however long, because the
-- length was only looked at when the row was stored.
DO $$
DECLARE body text := pg_get_functiondef('public.check_written_text()'::regprocedure); changed text;
BEGIN
    changed := replace(body, E'\nBEGIN\n    said :=', E'\nBEGIN\n'
        || E'    IF char_length(NEW.content) > (CASE TG_TABLE_NAME WHEN ''posts'' THEN 10000 ELSE 5000 END) OR char_length(facts ->> ''title'') > 200 THEN\n'
        || E'        RAISE EXCEPTION ''This is too long. Shorten it a little.'';\n    END IF;\n    said :=');
    IF changed = body THEN RAISE EXCEPTION 'check_written_text() has changed'; END IF;
    EXECUTE changed;
END $$;
UPDATE public.posts SET title = left(title, 200) WHERE char_length(title) > 200;
ALTER TABLE public.posts ADD CONSTRAINT post_title_length CHECK (char_length(title) <= 200);

-- Nobody searches for more than a line. A megabyte kept the database busy until the time limit.
CREATE OR REPLACE FUNCTION public.search_users(p_search_term text)
RETURNS TABLE(id uuid, username text, display_name text, avatar_url text, bio text)
LANGUAGE sql STABLE SET search_path = public, pg_temp AS $$
  SELECT p.id,p.username,p.display_name,p.avatar_url,p.bio
  FROM profiles p, (SELECT left(p_search_term, 100) AS term OFFSET 0) s
  WHERE auth.uid() IS NOT NULL AND public.is_session_allowed() AND p.member_status='approved' AND NOT p.is_banned
    AND (p.username ILIKE '%'||s.term||'%' OR p.display_name ILIKE '%'||s.term||'%')
  ORDER BY CASE WHEN p.username ILIKE s.term||'%' THEN 1 WHEN p.display_name ILIKE s.term||'%' THEN 2 ELSE 3 END,p.username
  LIMIT 20
$$;
DO $$
DECLARE body text := pg_get_functiondef('public.search_posts(text,uuid)'::regprocedure); changed text;
BEGIN
    changed := replace(body, 'plainto_tsquery(''english'',p_search_term)', 'plainto_tsquery(''english'',left(p_search_term,100))');
    IF changed = body THEN RAISE EXCEPTION 'search_posts() has changed'; END IF;
    EXECUTE changed;
END $$;

-- 7. How much one member can write -----------------------------------------------------
-- One request could store thousands of messages, each with its own alert. The limits
-- are far above what a person types in an hour. Admins and the server have none.
CREATE FUNCTION private.limit_writing() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE written integer;
BEGIN
    IF auth.uid() IS NULL OR is_platform_admin(auth.uid()) THEN RETURN NEW; END IF;
    EXECUTE format('SELECT count(*) FROM (SELECT FROM public.%I WHERE %I = $1 AND created_at > now() - interval ''1 hour'' LIMIT $2) hour', TG_TABLE_NAME, TG_ARGV[0])
        INTO written USING auth.uid(), TG_ARGV[1]::integer;
    IF written >= TG_ARGV[1]::integer THEN RAISE EXCEPTION 'That is a lot in one hour. Take a short break and try again'; END IF;
    RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.limit_writing() FROM PUBLIC, anon, authenticated;
CREATE INDEX messages_sender_newest ON public.messages (sender_id, created_at);
CREATE INDEX comments_author_newest ON public.comments (author_id, created_at);
CREATE INDEX posts_author_newest ON public.posts (author_id, created_at);
CREATE INDEX reactions_user_newest ON public.reactions (user_id, created_at);
-- "a_" so that it runs before the slower checks of the text.
CREATE TRIGGER a_limit_writing BEFORE INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION private.limit_writing('sender_id', '400');
CREATE TRIGGER a_limit_writing BEFORE INSERT ON public.comments FOR EACH ROW EXECUTE FUNCTION private.limit_writing('author_id', '200');
CREATE TRIGGER a_limit_writing BEFORE INSERT ON public.posts FOR EACH ROW EXECUTE FUNCTION private.limit_writing('author_id', '60');
CREATE TRIGGER a_limit_writing BEFORE INSERT ON public.reactions FOR EACH ROW EXECUTE FUNCTION private.limit_writing('user_id', '600');
CREATE TRIGGER a_limit_writing BEFORE INSERT ON public.follows FOR EACH ROW EXECUTE FUNCTION private.limit_writing('follower_id', '200');

-- Taking a reaction or a follow back and giving it again sent a new alert every time.
CREATE FUNCTION private.alert_once() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    IF EXISTS (SELECT FROM notifications n WHERE n.user_id = NEW.user_id AND n.actor_id = NEW.actor_id AND n.type = NEW.type
        AND n.source_id IS NOT DISTINCT FROM NEW.source_id AND n.created_at > now() - interval '1 day') THEN RETURN NULL; END IF;
    RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.alert_once() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER alert_once BEFORE INSERT ON public.notifications FOR EACH ROW
    WHEN (NEW.type IN ('new_reaction', 'new_follower') AND NEW.actor_id IS NOT NULL) EXECUTE FUNCTION private.alert_once();

-- One member could register any number of phones, and every alert goes to all of them.
CREATE OR REPLACE FUNCTION public.register_device(p_token text, p_platform text, p_version text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    IF auth.uid() IS NULL OR NOT onboarding_allowed() THEN RAISE EXCEPTION 'Account access is restricted'; END IF;
    INSERT INTO device_tokens (token, user_id, platform, app_version) VALUES (p_token, auth.uid(), p_platform, left(p_version, 40))
    ON CONFLICT (token) DO UPDATE SET user_id = excluded.user_id, platform = excluded.platform, app_version = excluded.app_version, last_seen_at = now();
    DELETE FROM device_tokens WHERE user_id = auth.uid() AND token IN (
        SELECT token FROM device_tokens WHERE user_id = auth.uid() ORDER BY (token = p_token) DESC, last_seen_at DESC, token OFFSET 10);
END $$;

-- 8. Hidden Roost features ---------------------------------------------------------------
-- Activations keep WordPress passwords as plain text. While the feature is off, nobody
-- can store one, not even the team.
DO $$
DECLARE body text := pg_get_functiondef('public.request_activation(uuid,uuid,text,text,text,text)'::regprocedure); changed text;
BEGIN
    changed := replace(body, E'\nBEGIN\n', E'\nBEGIN\n    IF coalesce((SELECT value FROM site_settings WHERE key = ''feature_activations''), ''disabled'') = ''disabled'' THEN RAISE EXCEPTION ''Activations are off''; END IF;\n');
    IF changed = body THEN RAISE EXCEPTION 'request_activation() has changed'; END IF;
    EXECUTE changed;
END $$;

-- 9. Rights that nobody uses ----------------------------------------------------------------
-- Row rules stopped these already; now there is nothing to stop.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public FROM authenticated;
REVOKE ALL ON public.password_reset_tokens, public.stripe_webhook_logs FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLES FROM authenticated;
