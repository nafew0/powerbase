-- Existing members retain access. Auth creates every subsequent account pending.
CREATE TYPE public.member_status AS ENUM ('pending','approved','declined');
ALTER TYPE public.notification_type ADD VALUE 'application_decision';
ALTER TABLE public.profiles
    ADD COLUMN member_status member_status NOT NULL DEFAULT 'approved',
    ADD COLUMN invited_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
    ADD COLUMN invited_at timestamptz,
    ADD COLUMN welcome_completed_at timestamptz;
ALTER TABLE profiles ALTER COLUMN member_status SET DEFAULT 'pending';

CREATE TABLE qr_sources (
    code text PRIMARY KEY DEFAULT substr(replace(gen_random_uuid()::text,'-',''),1,10)
        CHECK (code ~ '^[a-z0-9_-]{3,32}$'),
    label text NOT NULL CHECK (length(btrim(label)) BETWEEN 1 AND 80),
    created_by uuid DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE invites (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email text NOT NULL CHECK (email=lower(btrim(email)) AND length(email)<=254 AND email ~ '^[^@[:space:]]+@[^@[:space:]]+$'),
    name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 80),
    league_ids uuid[] NOT NULL CHECK (cardinality(league_ids)>0),
    invited_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
    sent_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL DEFAULT now()+interval '14 days',
    revoked_at timestamptz,
    accepted_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
    accepted_at timestamptz
);
CREATE UNIQUE INDEX invites_open_email ON invites(email) WHERE revoked_at IS NULL AND accepted_at IS NULL;

-- Invited members have a welcome record with no application questions.
CREATE TABLE applications (
    user_id uuid PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
    email text NOT NULL,
    name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 80),
    avatar_url text CHECK (length(avatar_url)<=2048 AND avatar_url ~ '^https?://[^/]+/api/upload/public/[A-Za-z0-9_-]+$'),
    intent text NOT NULL CHECK (intent IN ('find','offer','both')),
    league_ids uuid[] NOT NULL CHECK (cardinality(league_ids)>0),
    trade_id uuid REFERENCES trades(id),
    market_id uuid REFERENCES markets(id),
    contribution text,
    heard_from text,
    source_code text REFERENCES qr_sources(code),
    invite_id uuid UNIQUE REFERENCES invites(id),
    submitted_at timestamptz NOT NULL DEFAULT now(),
    status member_status NOT NULL DEFAULT 'pending',
    reviewed_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
    reviewed_at timestamptz,
    reason text CHECK (length(reason)<=500),
    CHECK ((intent='find' AND trade_id IS NULL AND market_id IS NULL)
        OR (intent<>'find' AND trade_id IS NOT NULL AND market_id IS NOT NULL)),
    CHECK (invite_id IS NOT NULL OR (contribution IS NOT NULL AND length(btrim(contribution)) BETWEEN 15 AND 500
        AND heard_from IS NOT NULL AND length(btrim(heard_from)) BETWEEN 2 AND 120))
);
CREATE INDEX applications_queue ON applications(status,submitted_at);
ALTER TABLE qr_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE applications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON qr_sources, invites, applications FROM PUBLIC, anon, authenticated;
GRANT SELECT ON qr_sources, invites, applications TO authenticated;
GRANT ALL ON qr_sources, invites, applications TO service_role;

-- Separate the original session test from community access. Security definer
-- avoids recursing through the profiles policies.
CREATE FUNCTION public.onboarding_allowed() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
    SELECT EXISTS (SELECT FROM profiles p WHERE p.id=auth.uid()
        AND NOT (p.is_banned AND (p.ban_expires_at IS NULL OR p.ban_expires_at>now()))
        AND (NOT coalesce(p.two_factor_enabled,false) OR auth.jwt()->>'aal'='aal2'))
$$;
CREATE OR REPLACE FUNCTION public.is_session_allowed() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
    SELECT auth.uid() IS NULL OR (onboarding_allowed() AND EXISTS (
        SELECT FROM profiles WHERE id=auth.uid()
          AND (member_status='approved' OR role IN ('admin','superadmin','moderator'))))
$$;

-- Keep the self read required for routing and suspension notices. Modification
-- still requires full access. No anonymous browsing through the old grants.
REVOKE SELECT ON profiles,groups FROM anon;
ALTER POLICY "Require active MFA-valid session" ON profiles
    USING ((id=auth.uid() AND (NOT coalesce(two_factor_enabled,false) OR auth.jwt()->>'aal'='aal2'))
        OR (is_session_allowed() AND (member_status='approved' OR role IN ('admin','superadmin','moderator')
            OR is_platform_admin(auth.uid()))))
    WITH CHECK (is_session_allowed());
CREATE POLICY "Only members edit profiles" ON profiles AS RESTRICTIVE FOR UPDATE TO authenticated
    USING (is_session_allowed()) WITH CHECK (is_session_allowed());

-- SECURITY INVOKER distinguishes table writes from the reviewed definer RPCs.
CREATE FUNCTION public.guard_membership() RETURNS trigger LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
BEGIN
    IF current_user IN ('authenticated','anon') AND
        (OLD.member_status,OLD.invited_by,OLD.invited_at,OLD.welcome_completed_at)
        IS DISTINCT FROM (NEW.member_status,NEW.invited_by,NEW.invited_at,NEW.welcome_completed_at)
    THEN RAISE EXCEPTION 'Membership is managed by PowerBase'; END IF;
    IF NEW.role IN ('admin','superadmin','moderator') THEN NEW.member_status:='approved'; END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER guard_membership BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION guard_membership();

CREATE POLICY "Only active members chat" ON messages AS RESTRICTIVE FOR ALL TO authenticated
    USING (is_session_allowed() AND auth.uid() IN (sender_id,recipient_id))
    WITH CHECK (is_session_allowed() AND EXISTS (
        SELECT FROM profiles p WHERE p.id=recipient_id AND p.member_status='approved'
        AND NOT (p.is_banned AND (p.ban_expires_at IS NULL OR p.ban_expires_at>now()))));

CREATE POLICY "Read own application or review queue" ON applications FOR SELECT TO authenticated
    USING (onboarding_allowed() AND (user_id=auth.uid() OR is_platform_admin(auth.uid())));
CREATE POLICY "Admin invite list" ON invites FOR SELECT TO authenticated
    USING (is_session_allowed() AND is_platform_admin(auth.uid()));
CREATE POLICY "Admin QR sources" ON qr_sources FOR SELECT TO authenticated
    USING (is_session_allowed() AND is_platform_admin(auth.uid()));

-- Pending accounts can choose from public league names and their lookup values,
-- without reading groups, their creators or their membership lists.
CREATE FUNCTION public.join_choices() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
    SELECT jsonb_build_object(
        'leagues',(SELECT jsonb_agg(jsonb_build_object('id',id,'name',name,'slug',slug,'description',description) ORDER BY name)
                   FROM groups WHERE NOT is_private),
        'trades',(SELECT jsonb_agg(t ORDER BY name) FROM trades t),
        'markets',(SELECT jsonb_agg(m ORDER BY m.name) FROM markets m JOIN groups g ON g.id=m.group_id WHERE NOT g.is_private))
    WHERE onboarding_allowed() AND EXISTS (SELECT FROM profiles WHERE id=auth.uid() AND member_status<>'declined')
$$;

CREATE FUNCTION public.claim_invite() RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE actor uuid:=auth.uid(); invitation invites; account_email text;
BEGIN
    IF NOT onboarding_allowed() THEN RAISE EXCEPTION 'Sign in to continue'; END IF;
    SELECT lower(email) INTO account_email FROM auth.users WHERE id=actor AND email_confirmed_at IS NOT NULL;
    PERFORM 1 FROM profiles WHERE id=actor AND member_status<>'approved' FOR UPDATE;
    IF NOT FOUND THEN RETURN false; END IF;
    SELECT * INTO invitation FROM invites WHERE email=account_email AND revoked_at IS NULL
        AND accepted_at IS NULL AND expires_at>now() FOR UPDATE;
    IF NOT FOUND THEN RETURN false; END IF;
    UPDATE invites SET accepted_at=now(),accepted_by=actor WHERE id=invitation.id;
    UPDATE profiles SET member_status='approved',invited_by=invitation.invited_by,
        invited_at=invitation.sent_at,display_name=invitation.name WHERE id=actor;
    UPDATE applications SET status='approved',reviewed_at=now(),reviewed_by=invitation.invited_by,
        invite_id=invitation.id,league_ids=invitation.league_ids,reason=NULL WHERE user_id=actor;
    INSERT INTO group_members (user_id,group_id) SELECT actor,unnest(invitation.league_ids) ON CONFLICT DO NOTHING;
    RETURN true;
END $$;

CREATE FUNCTION public.submit_join(p_name text,p_avatar text,p_intent text,p_leagues uuid[],p_trade uuid,
    p_market uuid,p_contribution text,p_heard text,p_source text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE actor uuid:=auth.uid(); account_email text; person profiles; invitation invites; chosen uuid[];
BEGIN
    IF NOT onboarding_allowed() THEN RAISE EXCEPTION 'Sign in to continue'; END IF;
    SELECT lower(email) INTO account_email FROM auth.users WHERE id=actor AND email_confirmed_at IS NOT NULL;
    IF account_email IS NULL THEN RAISE EXCEPTION 'Confirm your email first'; END IF;
    SELECT * INTO person FROM profiles WHERE id=actor FOR UPDATE;
    IF person.invited_at IS NOT NULL AND person.welcome_completed_at IS NULL AND person.member_status='approved' THEN
        SELECT * INTO STRICT invitation FROM invites WHERE accepted_by=actor AND accepted_at IS NOT NULL
            ORDER BY accepted_at DESC LIMIT 1;
        chosen:=invitation.league_ids;
    ELSIF person.member_status='pending' AND NOT EXISTS(SELECT FROM applications WHERE user_id=actor) THEN
        chosen:=p_leagues;
    ELSE RAISE EXCEPTION 'Already submitted'; END IF;
    IF cardinality(chosen) IS NULL OR cardinality(chosen)=0 OR cardinality(chosen)<>(
        SELECT count(*) FROM groups WHERE id=ANY(chosen) AND NOT is_private)
    THEN RAISE EXCEPTION 'Choose valid leagues'; END IF;
    IF p_intent<>'find' AND NOT EXISTS (
        SELECT FROM markets m JOIN groups g ON g.id=m.group_id CROSS JOIN trades t
        WHERE m.id=p_market AND m.group_id=ANY(chosen) AND t.id=p_trade
        AND t.scope IN ('all',CASE WHEN g.slug='esmg' THEN 'esmg' ELSE 'regional' END))
    THEN RAISE EXCEPTION 'Choose a matching trade and area'; END IF;
    IF invitation.id IS NULL AND p_source IS NOT NULL AND NOT EXISTS(SELECT FROM qr_sources WHERE code=p_source)
    THEN RAISE EXCEPTION 'Unknown QR source'; END IF;
    INSERT INTO applications(user_id,email,name,avatar_url,intent,league_ids,trade_id,market_id,
        contribution,heard_from,source_code,invite_id,status)
    VALUES(actor,account_email,btrim(p_name),p_avatar,p_intent,chosen,p_trade,p_market,
        CASE WHEN invitation.id IS NULL THEN btrim(p_contribution) END,
        CASE WHEN invitation.id IS NULL THEN btrim(p_heard) END,
        CASE WHEN invitation.id IS NULL THEN p_source END,invitation.id,person.member_status)
    ON CONFLICT (user_id) DO UPDATE SET name=excluded.name,avatar_url=excluded.avatar_url,
        intent=excluded.intent,trade_id=excluded.trade_id,market_id=excluded.market_id;
    UPDATE profiles SET display_name=btrim(p_name),avatar_url=p_avatar,welcome_completed_at=now() WHERE id=actor;
END $$;

-- Only the API may decide. The actor is obtained from auth.getUser(token).
CREATE FUNCTION public.review_application(p_actor uuid,p_user uuid,p_approve boolean,p_reason text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE entry applications; decision member_status:=CASE WHEN p_approve THEN 'approved' ELSE 'declined' END;
BEGIN
    IF NOT is_platform_admin(p_actor) THEN RAISE EXCEPTION 'Admin required'; END IF;
    PERFORM 1 FROM profiles WHERE id=p_user AND member_status='pending' FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'No pending member'; END IF;
    UPDATE applications SET status=decision,reviewed_by=p_actor,reviewed_at=now(),reason=nullif(btrim(p_reason),'')
        WHERE user_id=p_user AND status='pending' RETURNING * INTO entry;
    IF NOT FOUND THEN RAISE EXCEPTION 'No pending application'; END IF;
    UPDATE profiles SET member_status=decision WHERE id=p_user;
    IF p_approve THEN
        INSERT INTO group_members(user_id,group_id) SELECT p_user,unnest(entry.league_ids) ON CONFLICT DO NOTHING;
    END IF;
    INSERT INTO notifications(user_id,type,title,message,link) VALUES(p_user,'application_decision',
        CASE WHEN p_approve THEN 'Welcome to PowerBase' ELSE 'Your application was declined' END,entry.reason,
        CASE WHEN p_approve THEN '/' ELSE '/join' END);
    RETURN entry.email;
END $$;

REVOKE ALL ON FUNCTION review_application,guard_membership,onboarding_allowed,claim_invite,join_choices,submit_join
    FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION onboarding_allowed,claim_invite,join_choices,submit_join TO authenticated;
GRANT EXECUTE ON FUNCTION review_application TO service_role;

-- Roost granted authenticated EXECUTE by default, including server jobs and
-- unrestricted aggregate helpers. These remain available to the trusted server.
REVOKE EXECUTE ON FUNCTION get_user_id_by_email,cleanup_expired_reset_tokens,
    cleanup_old_notifications,calculate_user_points,update_leaderboard_entry,
    get_user_post_count,get_user_comment_count,get_group_member_count,get_group_online_count,
    get_notification_preferences,get_admin_stats,get_user_growth,get_activity_stats,
    get_user_role,is_user_banned FROM authenticated;

-- The policy helpers run with owner privileges. Never reveal another
-- member's role or group membership to a restricted session.
CREATE OR REPLACE FUNCTION public.is_group_member(group_id UUID, user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF NOT public.is_session_allowed() THEN RETURN false; END IF;
    RETURN EXISTS (
        SELECT 1 FROM group_members
        WHERE group_members.group_id = $1
        AND group_members.user_id = $2
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.is_group_admin_or_mod(group_id UUID, user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF NOT public.is_session_allowed() THEN RETURN false; END IF;
    RETURN EXISTS (
        SELECT 1 FROM group_members
        WHERE group_members.group_id = $1
        AND group_members.user_id = $2
        AND group_members.role IN ('admin', 'moderator')
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.is_platform_admin(user_uuid UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF NOT public.is_session_allowed() THEN RETURN false; END IF;
    RETURN EXISTS (
        SELECT 1 FROM profiles
        WHERE id = user_uuid
        AND role IN ('admin', 'superadmin')
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.is_platform_moderator(user_uuid UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF NOT public.is_session_allowed() THEN RETURN false; END IF;
    RETURN EXISTS (
        SELECT 1 FROM profiles
        WHERE id = user_uuid
        AND role IN ('moderator', 'admin', 'superadmin')
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.is_superadmin(user_uuid UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF NOT public.is_session_allowed() THEN RETURN false; END IF;
    RETURN EXISTS (
        SELECT 1 FROM profiles
        WHERE id = user_uuid
        AND role = 'superadmin'
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.check_group_membership(p_group_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
STABLE
AS $$
BEGIN
    IF NOT public.is_session_allowed() THEN RETURN false; END IF;
    RETURN EXISTS (
        SELECT 1 FROM group_members
        WHERE group_id = p_group_id AND user_id = p_user_id
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.check_group_admin(p_group_id UUID, p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
STABLE
AS $$
BEGIN
    IF NOT public.is_session_allowed() THEN RETURN false; END IF;
    RETURN EXISTS (
        SELECT 1 FROM group_members
        WHERE group_id = p_group_id AND user_id = p_user_id
        AND role IN ('admin', 'moderator')
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.is_group_public(p_group_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
STABLE
AS $$
BEGIN
    IF NOT public.is_session_allowed() THEN RETURN false; END IF;
    RETURN EXISTS (
        SELECT 1 FROM groups WHERE id = p_group_id AND is_private = false
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.search_users(p_search_term TEXT)
RETURNS TABLE(id UUID,username TEXT,display_name TEXT,avatar_url TEXT,bio TEXT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
  SELECT p.id,p.username,p.display_name,p.avatar_url,p.bio
  FROM profiles p
  WHERE auth.uid() IS NOT NULL AND public.is_session_allowed() AND p.member_status='approved' AND NOT p.is_banned
    AND (p.username ILIKE '%'||p_search_term||'%' OR p.display_name ILIKE '%'||p_search_term||'%')
  ORDER BY CASE WHEN p.username ILIKE p_search_term||'%' THEN 1 WHEN p.display_name ILIKE p_search_term||'%' THEN 2 ELSE 3 END,p.username
  LIMIT 20
$$;
