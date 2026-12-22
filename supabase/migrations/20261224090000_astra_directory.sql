-- P4: business profiles, badges, directory and saved contacts.
--
-- Members never write these tables directly. Every change goes through a
-- function bound to auth.uid(), and other members read only what
-- member_business_profile(), search_directory() and list_saved_contacts()
-- return. A locked profile therefore has no route that shows or fills it early.
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- 1. Value checks shared by the tables below.
CREATE FUNCTION public.valid_social_links(p_links jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = public, pg_temp AS $$
    SELECT CASE WHEN jsonb_typeof(p_links) <> 'object' THEN false ELSE NOT EXISTS (
        SELECT FROM jsonb_each(p_links) AS link(site, value)
        WHERE jsonb_typeof(value) <> 'string' OR length(value #>> '{}') > 200
           OR (value #>> '{}') !~* CASE site
                WHEN 'facebook'  THEN '^https://([a-z0-9-]+\.)?(facebook|fb)\.com/[^[:space:]<>"]+$'
                WHEN 'instagram' THEN '^https://(www\.)?instagram\.com/[^[:space:]<>"]+$'
                WHEN 'linkedin'  THEN '^https://([a-z0-9-]+\.)?linkedin\.com/[^[:space:]<>"]+$'
                WHEN 'tiktok'    THEN '^https://(www\.)?tiktok\.com/[^[:space:]<>"]+$'
                WHEN 'youtube'   THEN '^https://((www\.|m\.)?youtube\.com|youtu\.be)/[^[:space:]<>"]+$'
                WHEN 'x'         THEN '^https://(www\.)?(x|twitter)\.com/[^[:space:]<>"]+$'
                ELSE '^$' END
    ) END
$$;
-- Photos live in the member's own private folder: private:users/<id>/business/<file>
CREATE FUNCTION public.valid_business_photos(p_user uuid, p_photos text[]) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = public, pg_temp AS $$
    SELECT cardinality(p_photos) <= 5
       AND cardinality(p_photos) = (SELECT count(DISTINCT photo) FROM unnest(p_photos) photo
            WHERE length(photo) <= 400 AND photo ~ ('^private:users/' || p_user || '/business/[A-Za-z0-9._-]+$'))
$$;

-- 2. Tables.
CREATE TABLE public.business_profiles (
    user_id uuid PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
    -- Basic listing, open from approval. headline is the one-line offer, or
    -- what the member is looking for when they only seek.
    intent text CHECK (intent IN ('find', 'offer', 'both')),
    trade_id uuid REFERENCES trades(id),
    market_id uuid REFERENCES markets(id),
    headline text CHECK (headline = btrim(headline) AND length(headline) BETWEEN 1 AND 120
        AND headline !~* '(https?://|www\.)'),
    listing_saved_at timestamptz,
    -- Full profile.
    bio text CHECK (bio = btrim(bio) AND length(bio) BETWEEN 1 AND 1500),
    photos text[] NOT NULL DEFAULT '{}' CHECK (valid_business_photos(user_id, photos)),
    social_links jsonb NOT NULL DEFAULT '{}' CHECK (valid_social_links(social_links)),
    website text CHECK (length(website) <= 200
        AND website ~* '^https://([a-z0-9-]+\.)+[a-z]{2,}(:[0-9]+)?([/?#][^[:space:]<>"]*)?$'),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CHECK (intent IS DISTINCT FROM 'find' OR trade_id IS NULL)
);
CREATE INDEX business_profiles_trade ON business_profiles(trade_id);
CREATE INDEX business_profiles_market ON business_profiles(market_id);

-- Up to five more areas (P7 matches requests on these and on market_id).
CREATE TABLE public.business_areas (
    user_id uuid NOT NULL REFERENCES business_profiles(user_id) ON DELETE CASCADE,
    market_id uuid NOT NULL REFERENCES markets(id) ON DELETE CASCADE,
    position smallint NOT NULL CHECK (position BETWEEN 1 AND 5),
    PRIMARY KEY (user_id, market_id),
    UNIQUE (user_id, position)
);
CREATE INDEX business_areas_market ON business_areas(market_id);

-- Its own table and its own gate, can_view_contacts(), so P7 and P8 can
-- narrow access without touching the rest of the profile.
CREATE TABLE public.contact_methods (
    user_id uuid PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
    phone text CHECK (phone ~ '^[+(]?[0-9][0-9 ().-]{5,23}$'),
    email text CHECK (length(email) <= 254 AND email ~ '^[^@[:space:]<>"]+@[^@[:space:]<>"]+\.[^@[:space:]<>"]+$'),
    whatsapp text CHECK (whatsapp ~ '^\+[1-9][0-9]{7,14}$'),
    messenger text CHECK (length(messenger) <= 200
        AND messenger ~* '^https://(m\.me|(www\.)?messenger\.com|(www\.|m\.)?facebook\.com)/[^[:space:]<>"]+$'),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- One row once unlocked, and never removed: losing points does not lock again.
CREATE TABLE public.full_profile_unlocks (
    user_id uuid PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
    full_profile_unlocked_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.trade_badges (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    trade_id uuid NOT NULL REFERENCES trades(id),
    user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    assigned_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
    assigned_at timestamptz NOT NULL DEFAULT now(),
    removed_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
    removed_at timestamptz
);
CREATE UNIQUE INDEX trade_badges_one_holder ON trade_badges(group_id, trade_id) WHERE removed_at IS NULL;
CREATE INDEX trade_badges_user ON trade_badges(user_id) WHERE removed_at IS NULL;

CREATE TABLE public.member_verifications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    verified_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
    verified_at timestamptz NOT NULL DEFAULT now(),
    removed_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
    removed_at timestamptz
);
CREATE UNIQUE INDEX member_verifications_current ON member_verifications(user_id) WHERE removed_at IS NULL;

CREATE TABLE public.saved_contacts (
    owner_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    contact_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    note text CHECK (note = btrim(note) AND length(note) BETWEEN 1 AND 1000),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (owner_id, contact_id),
    CHECK (owner_id <> contact_id)
);

-- 3. Direct access: members read their own rows, admins read badge history.
-- The API's service role has no access at all to private notes.
ALTER TABLE business_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE full_profile_unlocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE trade_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE member_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_contacts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON business_profiles, business_areas, contact_methods, full_profile_unlocks, trade_badges,
    member_verifications, saved_contacts FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON business_profiles, business_areas, contact_methods, full_profile_unlocks, trade_badges,
    member_verifications, saved_contacts TO authenticated;
GRANT SELECT ON business_profiles, business_areas, full_profile_unlocks, trade_badges, member_verifications TO service_role;

CREATE POLICY "Own business profile" ON business_profiles FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own areas" ON business_areas FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own contact methods" ON contact_methods FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own unlock" ON full_profile_unlocks FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Admins read badge history" ON trade_badges FOR SELECT TO authenticated USING (is_platform_admin(auth.uid()));
CREATE POLICY "Admins read verification history" ON member_verifications FOR SELECT TO authenticated USING (is_platform_admin(auth.uid()));
CREATE POLICY "Only the owner reads saved contacts" ON saved_contacts FOR SELECT TO authenticated USING (owner_id = auth.uid());

CREATE POLICY "Require active MFA-valid session" ON business_profiles AS RESTRICTIVE TO authenticated USING (is_session_allowed()) WITH CHECK (is_session_allowed());
CREATE POLICY "Require active MFA-valid session" ON business_areas AS RESTRICTIVE TO authenticated USING (is_session_allowed()) WITH CHECK (is_session_allowed());
CREATE POLICY "Require active MFA-valid session" ON contact_methods AS RESTRICTIVE TO authenticated USING (is_session_allowed()) WITH CHECK (is_session_allowed());
CREATE POLICY "Require active MFA-valid session" ON full_profile_unlocks AS RESTRICTIVE TO authenticated USING (is_session_allowed()) WITH CHECK (is_session_allowed());
CREATE POLICY "Require active MFA-valid session" ON trade_badges AS RESTRICTIVE TO authenticated USING (is_session_allowed()) WITH CHECK (is_session_allowed());
CREATE POLICY "Require active MFA-valid session" ON member_verifications AS RESTRICTIVE TO authenticated USING (is_session_allowed()) WITH CHECK (is_session_allowed());
CREATE POLICY "Require active MFA-valid session" ON saved_contacts AS RESTRICTIVE TO authenticated USING (is_session_allowed()) WITH CHECK (is_session_allowed());

-- 4. Gates. Internal, with the viewer as an argument so the API can use them
-- too. P8 adds blocking to can_view_member; P7 can narrow can_view_contacts.
CREATE FUNCTION public.can_view_member(p_viewer uuid, p_member uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT p_viewer IS NOT NULL AND EXISTS (SELECT FROM profiles p WHERE p.id = p_member AND p.member_status = 'approved'
        AND NOT (coalesce(p.is_banned, false) AND (p.ban_expires_at IS NULL OR p.ban_expires_at > now())))
$$;
CREATE FUNCTION public.is_full_profile_open(p_member uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT EXISTS (SELECT FROM full_profile_unlocks WHERE user_id = p_member)
$$;
-- Contact methods belong to the full profile and to members who offer
-- something. A buyer's phone or email is never shown to anyone else.
CREATE FUNCTION public.can_view_contacts(p_viewer uuid, p_member uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT can_view_member(p_viewer, p_member) AND is_full_profile_open(p_member)
       AND (p_viewer = p_member OR EXISTS (SELECT FROM business_profiles WHERE user_id = p_member AND intent IN ('offer', 'both')))
$$;
CREATE FUNCTION public.can_have_website(p_member uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT EXISTS (SELECT FROM trade_badges WHERE user_id = p_member AND removed_at IS NULL)
        OR EXISTS (SELECT FROM profiles WHERE id = p_member AND role IN ('admin', 'superadmin'))
$$;
-- Asked by GET /api/upload/content before it returns a photo.
CREATE FUNCTION public.can_view_business_photo(p_viewer uuid, p_key text) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE owner uuid := substring(p_key FROM '^users/([0-9a-f]{8}-[0-9a-f-]{27})/business/[A-Za-z0-9._-]+$')::uuid;
BEGIN
    RETURN owner IS NOT NULL AND (owner = p_viewer OR (can_view_member(p_viewer, owner) AND is_full_profile_open(owner)
        AND EXISTS (SELECT FROM business_profiles WHERE user_id = owner AND photos @> ARRAY['private:' || p_key])));
END $$;

-- 5. Unlocking. One rule for the triggers and the hourly job.
CREATE FUNCTION public.unlock_full_profiles(p_now timestamptz DEFAULT now(), p_user uuid DEFAULT NULL) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE member uuid; opened integer := 0;
BEGIN
    FOR member IN
        INSERT INTO full_profile_unlocks (user_id, full_profile_unlocked_at)
        SELECT p.id, p_now FROM profiles p
        WHERE p.member_status = 'approved' AND (p_user IS NULL OR p.id = p_user)
          AND NOT is_full_profile_open(p.id)
          AND (p.invited_at IS NOT NULL OR p.role IN ('admin', 'superadmin')
            OR (p.approved_at <= p_now - interval '168 hours' AND member_points(p.id) >= 75))
        ON CONFLICT DO NOTHING RETURNING user_id
    LOOP
        opened := opened + 1;
        PERFORM award_achievement(member, 'full_profile_unlocked');
    END LOOP;
    RETURN opened;
END $$;

CREATE FUNCTION public.on_points_check_full_profile() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    PERFORM unlock_full_profiles(now(), CASE WHEN TG_OP = 'DELETE' THEN OLD.user_id ELSE NEW.user_id END);
    RETURN NULL;
END $$;
CREATE TRIGGER check_full_profile AFTER INSERT OR UPDATE OR DELETE ON point_activities
    FOR EACH ROW EXECUTE FUNCTION on_points_check_full_profile();

-- The caller's own progress (profile page, P6's Me page).
CREATE FUNCTION public.full_profile_progress()
RETURNS TABLE (unlocked boolean, unlocked_at timestamptz, days_left integer, points_left integer, points integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT u.user_id IS NOT NULL, u.full_profile_unlocked_at,
        CASE WHEN u.user_id IS NOT NULL THEN 0 ELSE greatest(0,
            ceil(extract(epoch FROM p.approved_at + interval '168 hours' - now()) / 86400))::integer END,
        CASE WHEN u.user_id IS NOT NULL THEN 0 ELSE greatest(0, 75 - member_points(p.id)) END,
        member_points(p.id)
    FROM profiles p LEFT JOIN full_profile_unlocks u ON u.user_id = p.id
    WHERE p.id = auth.uid() AND is_session_allowed()
$$;

-- 6. The listing starts from the member's application and stays in step with it
-- until the member saves the listing (an invited member answers after joining).
CREATE FUNCTION public.prefill_listing(p_user uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
    INSERT INTO business_profiles (user_id, intent, trade_id, market_id)
    SELECT p.id, a.intent, a.trade_id, a.market_id
    FROM profiles p LEFT JOIN applications a ON a.user_id = p.id
    WHERE p.id = p_user AND p.member_status = 'approved'
    ON CONFLICT (user_id) DO UPDATE SET intent = excluded.intent, trade_id = excluded.trade_id, market_id = excluded.market_id
        WHERE business_profiles.listing_saved_at IS NULL AND excluded.intent IS NOT NULL
$$;
CREATE FUNCTION public.on_member_approved() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    PERFORM prefill_listing(NEW.id);
    PERFORM unlock_full_profiles(now(), NEW.id);
    RETURN NULL;
END $$;
CREATE TRIGGER prepare_business_profile AFTER INSERT OR UPDATE OF member_status, role, invited_at, approved_at ON profiles
    FOR EACH ROW WHEN (NEW.member_status = 'approved') EXECUTE FUNCTION on_member_approved();
CREATE FUNCTION public.on_application_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    PERFORM prefill_listing(NEW.user_id);
    RETURN NULL;
END $$;
CREATE TRIGGER prefill_listing AFTER INSERT OR UPDATE OF intent, trade_id, market_id ON applications
    FOR EACH ROW EXECUTE FUNCTION on_application_change();

-- Checklist step: trade, primary area and one line. A member who only seeks has
-- no trade, so their area and one line about what they need are enough.
CREATE FUNCTION public.on_listing_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    IF NEW.headline IS NOT NULL AND NEW.market_id IS NOT NULL AND (NEW.intent = 'find' OR NEW.trade_id IS NOT NULL) THEN
        PERFORM complete_checklist_step(NEW.user_id, 'basic_listing');
    END IF;
    RETURN NULL;
END $$;
CREATE TRIGGER check_basic_listing AFTER INSERT OR UPDATE OF intent, trade_id, market_id, headline ON business_profiles
    FOR EACH ROW EXECUTE FUNCTION on_listing_change();

-- Roost kept a bio, a website and a free-text place on profiles, where every
-- member could write and read them. Members now write them here instead.
CREATE FUNCTION public.guard_profile_text() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
    IF current_user IN ('authenticated', 'anon')
        AND (OLD.bio, OLD.website, OLD.location) IS DISTINCT FROM (NEW.bio, NEW.website, NEW.location) THEN
        RAISE EXCEPTION 'Edit your bio, areas and website on your business profile';
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER guard_profile_text BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION guard_profile_text();

-- 7. Saving.
-- An area counts when it belongs to a league the member is in (admins: any league).
CREATE FUNCTION public.can_use_market(p_member uuid, p_market uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT EXISTS (SELECT FROM markets m JOIN groups g ON g.id = m.group_id AND g.kind = 'league' WHERE m.id = p_market
        AND (EXISTS (SELECT FROM group_members gm WHERE gm.group_id = g.id AND gm.user_id = p_member)
          OR EXISTS (SELECT FROM profiles WHERE id = p_member AND role IN ('admin', 'superadmin'))))
$$;

CREATE FUNCTION public.save_business_listing(p_intent text, p_trade uuid, p_market uuid, p_headline text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE actor uuid := auth.uid(); line text := nullif(btrim(p_headline), '');
BEGIN
    IF actor IS NULL OR NOT is_session_allowed() THEN RAISE EXCEPTION 'Sign in to continue'; END IF;
    IF p_intent IS NULL OR p_intent NOT IN ('find', 'offer', 'both') THEN RAISE EXCEPTION 'Choose what you are here for'; END IF;
    IF line ~* '(https?://|www\.)' THEN RAISE EXCEPTION 'Leave links out of this line'; END IF;
    IF length(line) > 120 THEN RAISE EXCEPTION 'Keep this line to 120 characters'; END IF;
    IF p_market IS NOT NULL AND NOT can_use_market(actor, p_market) THEN RAISE EXCEPTION 'Choose an area in one of your leagues'; END IF;
    IF p_intent <> 'find' AND NOT EXISTS (
        SELECT FROM trades t, markets m JOIN groups g ON g.id = m.group_id WHERE t.id = p_trade AND m.id = p_market
        AND t.scope IN ('all', CASE WHEN g.slug = 'esmg' THEN 'esmg' ELSE 'regional' END))
    THEN RAISE EXCEPTION 'Choose a matching trade and area'; END IF;
    INSERT INTO business_profiles AS b (user_id, intent, trade_id, market_id, headline, listing_saved_at)
    VALUES (actor, p_intent, CASE WHEN p_intent <> 'find' THEN p_trade END, p_market, line, now())
    ON CONFLICT (user_id) DO UPDATE SET intent = excluded.intent, trade_id = excluded.trade_id, market_id = excluded.market_id,
        headline = excluded.headline, listing_saved_at = now(), updated_at = now();
    DELETE FROM business_areas WHERE user_id = actor AND market_id = p_market;
END $$;

CREATE FUNCTION public.save_full_profile(p_bio text, p_areas uuid[], p_photos text[], p_social_links jsonb, p_website text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE actor uuid := auth.uid(); about text := nullif(btrim(p_bio), ''); site text := nullif(btrim(p_website), '');
    areas uuid[] := coalesce(p_areas, '{}'); own_site boolean;
BEGIN
    IF actor IS NULL OR NOT is_session_allowed() THEN RAISE EXCEPTION 'Sign in to continue'; END IF;
    IF NOT is_full_profile_open(actor) THEN RAISE EXCEPTION 'Your full profile is still locked'; END IF;
    own_site := can_have_website(actor);
    IF site IS NOT NULL AND NOT own_site THEN RAISE EXCEPTION 'Website links are for badge holders'; END IF;
    IF about ~* '(https?://|www\.)' AND NOT own_site THEN RAISE EXCEPTION 'Leave links out of your bio'; END IF;
    IF cardinality(areas) > 5 THEN RAISE EXCEPTION 'Choose up to 5 more areas'; END IF;
    IF EXISTS (SELECT FROM unnest(areas) area WHERE NOT can_use_market(actor, area))
    THEN RAISE EXCEPTION 'Choose areas in your leagues'; END IF;
    INSERT INTO business_profiles (user_id) VALUES (actor) ON CONFLICT DO NOTHING;
    -- Someone who no longer holds a badge keeps a stored website, unseen.
    UPDATE business_profiles SET bio = about, photos = coalesce(p_photos, '{}'), social_links = coalesce(p_social_links, '{}'),
        website = CASE WHEN own_site THEN site ELSE website END, updated_at = now() WHERE user_id = actor;
    DELETE FROM business_areas WHERE user_id = actor;
    INSERT INTO business_areas (user_id, market_id, position)
    SELECT actor, area, row_number() OVER (ORDER BY min(place))
    FROM unnest(areas) WITH ORDINALITY AS picked(area, place)
    WHERE area IS DISTINCT FROM (SELECT market_id FROM business_profiles WHERE user_id = actor)
    GROUP BY area;
END $$;

CREATE FUNCTION public.save_contact_methods(p_phone text, p_email text, p_whatsapp text, p_messenger text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE actor uuid := auth.uid();
BEGIN
    IF actor IS NULL OR NOT is_session_allowed() THEN RAISE EXCEPTION 'Sign in to continue'; END IF;
    IF NOT is_full_profile_open(actor) THEN RAISE EXCEPTION 'Your full profile is still locked'; END IF;
    INSERT INTO contact_methods (user_id, phone, email, whatsapp, messenger)
    VALUES (actor, nullif(btrim(p_phone), ''), nullif(btrim(p_email), ''), nullif(btrim(p_whatsapp), ''), nullif(btrim(p_messenger), ''))
    ON CONFLICT (user_id) DO UPDATE SET phone = excluded.phone, email = excluded.email, whatsapp = excluded.whatsapp,
        messenger = excluded.messenger, updated_at = now();
END $$;

-- 8. Badges and verification, set by admins only.
CREATE FUNCTION public.trade_badge_holder(p_league uuid, p_trade uuid) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT b.user_id FROM trade_badges b
    WHERE b.group_id = p_league AND b.trade_id = p_trade AND b.removed_at IS NULL
      AND is_session_allowed() AND can_view_member(b.user_id, b.user_id)
$$;
CREATE FUNCTION public.set_trade_badge(p_league uuid, p_trade uuid, p_member uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE actor uuid := auth.uid(); league groups;
BEGIN
    IF actor IS NULL OR NOT is_platform_admin(actor) THEN RAISE EXCEPTION 'Admin required'; END IF;
    -- Serialises two admins choosing a holder in the same league.
    SELECT * INTO league FROM groups WHERE id = p_league AND kind = 'league' FOR UPDATE;
    IF NOT FOUND OR NOT EXISTS (SELECT FROM trades WHERE id = p_trade
        AND scope IN ('all', CASE WHEN league.slug = 'esmg' THEN 'esmg' ELSE 'regional' END))
    THEN RAISE EXCEPTION 'Choose a trade in this league'; END IF;
    IF NOT can_view_member(actor, p_member)
        OR NOT EXISTS (SELECT FROM group_members WHERE group_id = p_league AND user_id = p_member)
        OR NOT EXISTS (SELECT FROM business_profiles WHERE user_id = p_member AND intent IN ('offer', 'both'))
    THEN RAISE EXCEPTION 'Choose a member of this league who offers services'; END IF;
    IF EXISTS (SELECT FROM trade_badges WHERE group_id = p_league AND trade_id = p_trade AND user_id = p_member AND removed_at IS NULL)
    THEN RETURN; END IF;
    UPDATE trade_badges SET removed_at = now(), removed_by = actor
        WHERE group_id = p_league AND trade_id = p_trade AND removed_at IS NULL;
    INSERT INTO trade_badges (group_id, trade_id, user_id, assigned_by) VALUES (p_league, p_trade, p_member, actor);
END $$;
CREATE FUNCTION public.remove_trade_badge(p_badge uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    IF auth.uid() IS NULL OR NOT is_platform_admin(auth.uid()) THEN RAISE EXCEPTION 'Admin required'; END IF;
    UPDATE trade_badges SET removed_at = now(), removed_by = auth.uid() WHERE id = p_badge AND removed_at IS NULL;
END $$;
CREATE FUNCTION public.set_member_verified(p_member uuid, p_verified boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    IF auth.uid() IS NULL OR NOT is_platform_admin(auth.uid()) THEN RAISE EXCEPTION 'Admin required'; END IF;
    IF p_verified THEN
        IF NOT can_view_member(auth.uid(), p_member) THEN RAISE EXCEPTION 'Choose an approved member'; END IF;
        INSERT INTO member_verifications (user_id, verified_by) VALUES (p_member, auth.uid())
            ON CONFLICT (user_id) WHERE removed_at IS NULL DO NOTHING;
    ELSE
        UPDATE member_verifications SET removed_at = now(), removed_by = auth.uid() WHERE user_id = p_member AND removed_at IS NULL;
    END IF;
END $$;
-- Leaving a league, or no longer offering anything, gives up its badges.
CREATE FUNCTION public.end_trade_badges() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    IF TG_TABLE_NAME = 'group_members' THEN
        UPDATE trade_badges SET removed_at = now(), removed_by = auth.uid()
            WHERE group_id = OLD.group_id AND user_id = OLD.user_id AND removed_at IS NULL;
    ELSE
        UPDATE trade_badges SET removed_at = now(), removed_by = auth.uid() WHERE user_id = NEW.user_id AND removed_at IS NULL;
    END IF;
    RETURN NULL;
END $$;
CREATE TRIGGER end_trade_badges AFTER DELETE ON group_members FOR EACH ROW EXECUTE FUNCTION end_trade_badges();
CREATE TRIGGER end_trade_badges AFTER UPDATE OF intent ON business_profiles
    FOR EACH ROW WHEN (NEW.intent = 'find' AND OLD.intent IS DISTINCT FROM 'find') EXECUTE FUNCTION end_trade_badges();

-- 9. Reading. Private view: what any member may know about another, with one
-- place for the ranking and the searchable words. No client can select from it.
CREATE VIEW public.member_listings AS
SELECT p.id AS user_id, p.username, p.display_name, p.avatar_url, b.intent, b.trade_id, t.name AS trade,
    b.market_id, m.name AS area, b.headline, s.full_profile, v.verified, p.invited_at IS NOT NULL AS invited,
    host.display_name AS invited_by, held.badges,
    CASE WHEN jsonb_array_length(held.badges) > 0 THEN 1 WHEN v.verified OR p.invited_at IS NOT NULL THEN 2
        WHEN s.full_profile THEN 3 ELSE 4 END AS tier,
    lower(concat_ws(' ', p.display_name, p.username, t.name, held.trades, b.headline, m.name, joined.leagues,
        -- More areas count only once they are visible.
        CASE WHEN s.full_profile THEN (SELECT string_agg(more.name, ' ') FROM business_areas a JOIN markets more ON more.id = a.market_id
            WHERE a.user_id = p.id) END)) AS words
FROM profiles p
JOIN business_profiles b ON b.user_id = p.id
LEFT JOIN trades t ON t.id = b.trade_id
LEFT JOIN markets m ON m.id = b.market_id
LEFT JOIN profiles host ON host.id = p.invited_by
CROSS JOIN LATERAL (SELECT EXISTS (SELECT FROM full_profile_unlocks u WHERE u.user_id = p.id) AS full_profile) s
CROSS JOIN LATERAL (SELECT EXISTS (SELECT FROM member_verifications x WHERE x.user_id = p.id AND x.removed_at IS NULL) AS verified) v
CROSS JOIN LATERAL (SELECT coalesce(jsonb_agg(jsonb_build_object('league', g.name, 'trade', bt.name) ORDER BY g.name, bt.name), '[]') AS badges,
        string_agg(bt.name, ' ') AS trades
    FROM trade_badges tb JOIN groups g ON g.id = tb.group_id JOIN trades bt ON bt.id = tb.trade_id
    WHERE tb.user_id = p.id AND tb.removed_at IS NULL) held
CROSS JOIN LATERAL (SELECT string_agg(g.name, ' ') AS leagues FROM group_members gm
    JOIN groups g ON g.id = gm.group_id AND g.kind = 'league' WHERE gm.user_id = p.id) joined;
REVOKE ALL ON member_listings FROM PUBLIC, anon, authenticated, service_role;

-- Only members who offer something are listed. Every word must match.
CREATE FUNCTION public.search_directory(p_query text DEFAULT NULL, p_trade uuid DEFAULT NULL, p_area uuid DEFAULT NULL,
    p_league uuid DEFAULT NULL, p_limit integer DEFAULT 20, p_offset integer DEFAULT 0)
RETURNS TABLE (user_id uuid, username text, display_name text, avatar_url text, trade text, area text, headline text,
    full_profile boolean, verified boolean, invited boolean, invited_by text, badges jsonb, saved boolean, total bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT l.user_id, l.username, l.display_name, l.avatar_url, l.trade, l.area, l.headline, l.full_profile, l.verified,
        l.invited, l.invited_by, l.badges,
        EXISTS (SELECT FROM saved_contacts s WHERE s.owner_id = auth.uid() AND s.contact_id = l.user_id),
        count(*) OVER ()
    FROM member_listings l
    WHERE auth.uid() IS NOT NULL AND is_session_allowed() AND l.intent IN ('offer', 'both')
      AND can_view_member(auth.uid(), l.user_id)
      AND (p_trade IS NULL OR l.trade_id = p_trade OR EXISTS (SELECT FROM trade_badges b
            WHERE b.user_id = l.user_id AND b.trade_id = p_trade AND b.removed_at IS NULL))
      AND (p_area IS NULL OR l.market_id = p_area OR (l.full_profile AND EXISTS (SELECT FROM business_areas a
            WHERE a.user_id = l.user_id AND a.market_id = p_area)))
      AND (p_league IS NULL OR EXISTS (SELECT FROM group_members gm WHERE gm.user_id = l.user_id AND gm.group_id = p_league))
      AND NOT EXISTS (SELECT FROM regexp_split_to_table(lower(btrim(left(coalesce(p_query, ''), 100))), '[[:space:],]+') word
            WHERE word NOT IN ('', 'in', 'a', 'an', 'the', 'for', 'near', 'and', 'of') AND position(word IN l.words) = 0)
    ORDER BY l.tier, lower(l.display_name), l.user_id
    LIMIT least(greatest(coalesce(p_limit, 20), 1), 50) OFFSET greatest(coalesce(p_offset, 0), 0)
$$;

-- One member's page. "full" and "contacts" are null while they may not be seen,
-- for the owner too; the owner gets their progress from full_profile_progress().
CREATE FUNCTION public.member_business_profile(p_member uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT jsonb_build_object(
        'user_id', l.user_id, 'intent', l.intent, 'trade_id', l.trade_id, 'trade', l.trade, 'market_id', l.market_id,
        'area', l.area, 'headline', l.headline, 'full_profile', l.full_profile, 'verified', l.verified,
        'invited', l.invited, 'invited_by', l.invited_by, 'badges', l.badges,
        'leagues', (SELECT coalesce(jsonb_agg(jsonb_build_object('name', g.name, 'slug', g.slug) ORDER BY g.name), '[]')
            FROM group_members gm JOIN groups g ON g.id = gm.group_id AND g.kind = 'league' WHERE gm.user_id = l.user_id),
        'saved', EXISTS (SELECT FROM saved_contacts s WHERE s.owner_id = auth.uid() AND s.contact_id = l.user_id),
        'can_have_website', CASE WHEN l.user_id = auth.uid() THEN can_have_website(l.user_id) END,
        'full', CASE WHEN l.full_profile THEN (SELECT jsonb_build_object('bio', b.bio, 'photos', b.photos,
                'social_links', b.social_links, 'website', CASE WHEN can_have_website(b.user_id) THEN b.website END,
                'areas', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name) ORDER BY a.position), '[]')
                    FROM business_areas a JOIN markets m ON m.id = a.market_id WHERE a.user_id = b.user_id))
            FROM business_profiles b WHERE b.user_id = l.user_id) END,
        'contacts', CASE WHEN can_view_contacts(auth.uid(), l.user_id) THEN (SELECT jsonb_build_object('phone', c.phone,
                'email', c.email, 'whatsapp', c.whatsapp, 'messenger', c.messenger)
            FROM contact_methods c WHERE c.user_id = l.user_id) END)
    FROM member_listings l
    WHERE l.user_id = p_member AND auth.uid() IS NOT NULL AND is_session_allowed() AND can_view_member(auth.uid(), l.user_id)
$$;

-- 10. Saved contacts. A null note keeps the current one; an empty note clears it.
CREATE FUNCTION public.save_contact(p_contact uuid, p_note text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE actor uuid := auth.uid(); first_one boolean := NOT EXISTS (SELECT FROM saved_contacts WHERE owner_id = auth.uid());
BEGIN
    IF actor IS NULL OR NOT is_session_allowed() THEN RAISE EXCEPTION 'Sign in to continue'; END IF;
    IF p_contact = actor THEN RAISE EXCEPTION 'You cannot save yourself'; END IF;
    IF NOT can_view_member(actor, p_contact) THEN RAISE EXCEPTION 'This member is not available'; END IF;
    INSERT INTO saved_contacts AS s (owner_id, contact_id, note) VALUES (actor, p_contact, nullif(btrim(p_note), ''))
    ON CONFLICT (owner_id, contact_id) DO UPDATE
        SET note = CASE WHEN p_note IS NULL THEN s.note ELSE excluded.note END, updated_at = now();
    IF first_one THEN
        PERFORM award_achievement(actor, 'first_saved_contact');
        PERFORM complete_checklist_step(actor, 'first_saved_contact');
    END IF;
END $$;
CREATE FUNCTION public.remove_contact(p_contact uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
    DELETE FROM saved_contacts WHERE owner_id = auth.uid() AND contact_id = p_contact AND is_session_allowed()
$$;
CREATE FUNCTION public.list_saved_contacts()
RETURNS TABLE (user_id uuid, username text, display_name text, avatar_url text, trade text, area text, headline text,
    full_profile boolean, verified boolean, invited boolean, invited_by text, badges jsonb, note text, saved_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT l.user_id, l.username, l.display_name, l.avatar_url, l.trade, l.area, l.headline, l.full_profile, l.verified,
        l.invited, l.invited_by, l.badges, s.note, s.created_at
    FROM saved_contacts s JOIN member_listings l ON l.user_id = s.contact_id
    WHERE s.owner_id = auth.uid() AND is_session_allowed() AND can_view_member(auth.uid(), s.contact_id)
    ORDER BY lower(l.display_name), l.user_id
$$;

-- 11. Who may call what.
REVOKE ALL ON FUNCTION valid_social_links, valid_business_photos, can_view_member, is_full_profile_open, can_view_contacts,
    can_have_website, can_view_business_photo, unlock_full_profiles, on_points_check_full_profile, full_profile_progress,
    prefill_listing, on_member_approved, on_application_change, on_listing_change, guard_profile_text, can_use_market,
    save_business_listing, save_full_profile, save_contact_methods, trade_badge_holder, set_trade_badge, remove_trade_badge,
    set_member_verified, end_trade_badges, search_directory, member_business_profile, save_contact, remove_contact,
    list_saved_contacts FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION full_profile_progress, save_business_listing, save_full_profile, save_contact_methods,
    trade_badge_holder, set_trade_badge, remove_trade_badge, set_member_verified, search_directory, member_business_profile,
    save_contact, remove_contact, list_saved_contacts TO authenticated;
GRANT EXECUTE ON FUNCTION can_view_business_photo, trade_badge_holder TO service_role;

-- 12. Members who are already in. Roost's bio moves to the protected table; a
-- website moves only if it is a valid https address.
SELECT prefill_listing(id) FROM profiles WHERE member_status = 'approved';
UPDATE business_profiles b SET bio = btrim(left(btrim(p.bio), 1500)) FROM profiles p WHERE p.id = b.user_id AND btrim(p.bio) <> '';
UPDATE business_profiles b SET website = p.website FROM profiles p WHERE p.id = b.user_id AND length(p.website) <= 200
    AND p.website ~* '^https://([a-z0-9-]+\.)+[a-z]{2,}(:[0-9]+)?([/?#][^[:space:]<>"]*)?$';
UPDATE profiles SET bio = NULL, website = NULL WHERE (bio IS NOT NULL OR website IS NOT NULL)
    AND id IN (SELECT user_id FROM business_profiles);
SELECT unlock_full_profiles();

-- The seven days pass without a point change, so look once an hour.
SELECT cron.schedule('powerbase-unlock-full-profiles', '7 * * * *', 'SELECT public.unlock_full_profiles()');
