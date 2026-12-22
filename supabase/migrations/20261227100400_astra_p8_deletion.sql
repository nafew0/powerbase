-- P8, part 5: deleting an account.
--
-- Posts and comments stay, under "Former member", so conversations still make
-- sense. Everything else about the person goes, in one transaction: either the
-- whole account is gone or nothing changed. Files live outside the database, so
-- the same transaction leaves a note for the server, which deletes them and
-- tries again if storage is down.

-- 1. The note for the server. It is removed once the files are gone.
CREATE TABLE public.file_deletions (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    prefix text NOT NULL CHECK (prefix ~ '^users/[0-9a-f-]{36}/$'),
    -- Files of the community that this member uploaded: lesson videos, covers, documents.
    keep text[] NOT NULL DEFAULT '{}',
    -- Photos the other person sent in a chat that no longer exists.
    also text[] NOT NULL DEFAULT '{}',
    attempts integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    next_try_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.file_deletions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.file_deletions FROM anon, authenticated;
GRANT ALL ON public.file_deletions TO service_role;
CREATE POLICY "Require active MFA-valid session" ON public.file_deletions AS RESTRICTIVE FOR ALL TO authenticated
    USING ((SELECT is_session_allowed())) WITH CHECK ((SELECT is_session_allowed()));

-- 2. All that is kept about someone who was removed and then left: a fingerprint
-- of the email address, the reason and the date, so admins notice if they apply again.
CREATE TABLE public.removed_accounts (
    email_hash text PRIMARY KEY,
    reason text NOT NULL,
    removed_at timestamptz NOT NULL
);
ALTER TABLE public.removed_accounts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.removed_accounts FROM anon, authenticated;
GRANT SELECT, DELETE ON public.removed_accounts TO service_role;
CREATE POLICY "Require active MFA-valid session" ON public.removed_accounts AS RESTRICTIVE FOR ALL TO authenticated
    USING ((SELECT is_session_allowed())) WITH CHECK ((SELECT is_session_allowed()));
CREATE FUNCTION private.email_hash(p_email text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = public, pg_temp AS $$ SELECT encode(sha256(convert_to(lower(btrim(p_email)), 'UTF8')), 'hex') $$;
CREATE FUNCTION public.notice_removed_applicant() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    IF EXISTS (SELECT FROM removed_accounts WHERE email_hash = private.email_hash(NEW.email)) THEN
        PERFORM private.tell_admins('A removed member applied again', NEW.name || ' used the email address of a removed member. Reason then: '
            || (SELECT reason FROM removed_accounts WHERE email_hash = private.email_hash(NEW.email)), '/admin/applications', NULL, NEW.user_id);
    END IF;
    RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.notice_removed_applicant() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER notice_removed_applicant AFTER INSERT ON public.applications FOR EACH ROW EXECUTE FUNCTION public.notice_removed_applicant();

-- 3. A post never changes its author, except when the author leaves for good.
CREATE OR REPLACE FUNCTION public.guard_post_origin() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
    IF OLD.group_id IS DISTINCT FROM NEW.group_id OR (OLD.author_id IS DISTINCT FROM NEW.author_id
        AND (current_user IN ('authenticated', 'anon') OR NEW.author_id IS DISTINCT FROM private.former_member())) THEN
        RAISE EXCEPTION 'Post league and author cannot change';
    END IF;
    RETURN NEW;
END $$;

-- 4. The deletion itself. The server calls it after checking who is asking.
CREATE FUNCTION public.delete_member_account(p_user uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE person profiles; address text; mine text := 'users/' || p_user || '/'; gone uuid := private.former_member(); keep text[]; also text[]; nobody uuid := gen_random_uuid();
BEGIN
    SELECT * INTO person FROM profiles WHERE id = p_user AND id <> gone FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'This account does not exist'; END IF;
    IF person.role = 'superadmin' AND NOT EXISTS (SELECT FROM profiles WHERE role = 'superadmin' AND id <> p_user) THEN
        RAISE EXCEPTION 'You are the only owner. Make another member superadmin first';
    END IF;
    SELECT email INTO address FROM auth.users WHERE id = p_user;
    IF address IS NOT NULL AND is_user_banned(p_user) THEN
        INSERT INTO removed_accounts (email_hash, reason, removed_at)
        VALUES (private.email_hash(address), coalesce(nullif(btrim(person.ban_reason), ''), 'No reason given'), coalesce(person.banned_at, now()))
        ON CONFLICT (email_hash) DO UPDATE SET reason = excluded.reason, removed_at = excluded.removed_at;
    END IF;

    -- Files. A public address holds its storage key in base64url.
    SELECT coalesce(array_agg(DISTINCT key), '{}') INTO keep FROM (
        SELECT a.storage_key AS key FROM group_assets ga JOIN assets a ON a.id = ga.asset_id
        UNION ALL SELECT substr(video_url, 9) FROM recordings WHERE video_url LIKE 'private:%'
        UNION ALL SELECT convert_from(decode(rpad(translate(m[1], '-_', '+/'), (length(m[1]) + 3) / 4 * 4, '='), 'base64'), 'UTF8')
        FROM (SELECT avatar_url AS text FROM groups UNION ALL SELECT cover_url FROM groups UNION ALL SELECT thumbnail_url FROM modules
              UNION ALL SELECT thumbnail_url FROM recordings UNION ALL SELECT content FROM recordings) t, regexp_matches(t.text, '/api/upload/public/([A-Za-z0-9_-]+)', 'g') m
    ) k WHERE starts_with(key, mine);
    SELECT coalesce(array_agg(a.storage_key), '{}') INTO also FROM assets a JOIN messages m ON m.id = a.message_id
        WHERE p_user IN (m.sender_id, m.recipient_id) AND a.uploaded_by <> p_user AND a.storage_key IS NOT NULL;
    INSERT INTO file_deletions (prefix, keep, also) VALUES (mine, keep, also);

    -- What stays, under another name.
    UPDATE posts SET author_id = gone WHERE author_id = p_user;
    UPDATE comments SET author_id = gone WHERE author_id = p_user;
    UPDATE assets SET uploaded_by = gone WHERE uploaded_by = p_user AND EXISTS (SELECT FROM group_assets ga WHERE ga.asset_id = assets.id);
    UPDATE group_assets SET uploaded_by = gone WHERE uploaded_by = p_user;
    UPDATE recordings SET published_by = gone WHERE published_by = p_user;
    UPDATE modules SET created_by = gone WHERE created_by = p_user;
    UPDATE events SET created_by = gone WHERE created_by = p_user;
    UPDATE announcements SET created_by = gone WHERE created_by = p_user;
    UPDATE groups SET created_by = NULL WHERE created_by = p_user;
    UPDATE live_sessions SET created_by = gone WHERE created_by = p_user;
    UPDATE showcases SET moderated_by = gone WHERE moderated_by = p_user;
    UPDATE activation_requests SET processed_by = gone WHERE processed_by = p_user;
    UPDATE site_settings SET updated_by = NULL WHERE updated_by = p_user;
    UPDATE profiles SET banned_by = NULL WHERE banned_by = p_user;

    -- Moderation. An open report about a post or comment still needs a decision and
    -- keeps its text. A report about the person or a chat has nobody left to decide
    -- about. Closed reports lose what was said. The log keeps action, reason and date.
    UPDATE content_reports SET status = 'handled', closed_at = now() WHERE member_id = p_user AND status = 'open' AND kind IN ('member', 'message');
    UPDATE content_reports SET snapshot = '{}', note = NULL WHERE member_id = p_user AND status <> 'open';
    UPDATE content_reports SET target_id = nobody WHERE kind = 'member' AND target_id = p_user;
    UPDATE content_reports SET note = NULL WHERE reporter_id = p_user AND status <> 'open';
    UPDATE moderation_log SET target_id = NULL WHERE member_id = p_user AND kind = 'member';

    DELETE FROM invites WHERE accepted_by = p_user OR lower(email) = lower(address);
    DELETE FROM password_reset_tokens WHERE user_id = p_user;
    -- The rest hangs on the account: profile, listing, contacts and notes about
    -- them, requests, points and boards, chats (for both sides), alerts that name
    -- them, devices, blocks and sign-in data.
    DELETE FROM auth.users WHERE id = p_user;
END $$;
REVOKE ALL ON FUNCTION public.delete_member_account(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_member_account(uuid) TO service_role;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA private TO authenticated, service_role;
