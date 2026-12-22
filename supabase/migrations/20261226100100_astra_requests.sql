-- P7 service requests, part 2.
--
-- A request goes to the badge holder of its trade and league alone for 24
-- hours, then to every member who offers the trade in that area. opens_at is
-- the only thing that decides this, and it is compared with the clock on every
-- read, so a late job never hides or shows a request. The job sends notices,
-- asks the follow-up questions and closes old requests.
--
-- Members write nothing directly. Providers have no table route at all: they
-- read requests only through get_request() and requests_for_me(), which give
-- the buyer's name and photo and nothing else about the buyer.

-- 1. A buyer's own words may not carry a phone number, an email or a link.
CREATE FUNCTION public.has_contact_details(p_text text) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = public, pg_temp AS $$
    SELECT coalesce(p_text ~* '[^[:space:]@]+@[^[:space:]@]+\.[a-z]{2,}'
        OR p_text ~* '(https?://|www\.|(^|[^a-z])(m|wa)\.me/)'
        OR p_text ~ '(^|[^0-9])(\+?1[^0-9[:alpha:],$]{0,3})?[0-9]{3}[^0-9[:alpha:],$]{0,3}[0-9]{3}[^0-9[:alpha:],$]{0,3}[0-9]{4}($|[^0-9])'
        OR p_text ~ '\+[0-9][0-9 ().-]{7,}[0-9]', false)
$$;

-- 2. Tables.
CREATE TABLE public.service_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    buyer_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    trade_id uuid NOT NULL REFERENCES trades(id),
    market_id uuid NOT NULL REFERENCES markets(id),
    details text NOT NULL CHECK (details = btrim(details) AND length(details) BETWEEN 10 AND 1000 AND NOT has_contact_details(details)),
    status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
    -- Who had it first. Null when nobody held the badge.
    badge_holder_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    opens_at timestamptz NOT NULL DEFAULT now(),
    closes_at timestamptz NOT NULL DEFAULT now() + interval '14 days',
    announced_at timestamptz,
    closed_at timestamptz,
    close_reason text CHECK (close_reason IN ('connected', 'not_needed', 'no_match', 'expired', 'left_league')),
    -- For the metrics (document 17). Never cleared once set.
    first_interest_at timestamptz,
    connected_at timestamptz,
    connected_with uuid REFERENCES profiles(id) ON DELETE SET NULL,
    CHECK (opens_at >= created_at AND closes_at > created_at),
    CHECK ((status = 'closed') = (closed_at IS NOT NULL) AND (closed_at IS NULL) = (close_reason IS NULL))
);
CREATE INDEX service_requests_buyer ON service_requests(buyer_id, created_at DESC);
CREATE INDEX service_requests_open ON service_requests(trade_id, market_id) WHERE status = 'open';
COMMENT ON COLUMN service_requests.first_interest_at IS 'First provider who tapped Interested. Within 48 hours: first_interest_at <= created_at + interval ''48 hours''.';
COMMENT ON COLUMN service_requests.connected_at IS 'When the buyer first said they talked to someone, in a follow-up or when closing. Null: not confirmed.';
COMMENT ON COLUMN service_requests.connected_with IS 'The provider the buyer named. Null with connected_at set: someone else, or a deleted account.';

CREATE TABLE public.request_interests (
    request_id uuid NOT NULL REFERENCES service_requests(id) ON DELETE CASCADE,
    provider_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    note text NOT NULL CHECK (note = btrim(note) AND length(note) BETWEEN 1 AND 300),
    created_at timestamptz NOT NULL DEFAULT now(),
    withdrawn_at timestamptz,
    PRIMARY KEY (request_id, provider_id)
);
CREATE INDEX request_interests_provider ON request_interests(provider_id);

CREATE TABLE public.request_recommendations (
    request_id uuid PRIMARY KEY REFERENCES service_requests(id) ON DELETE CASCADE,
    member_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    admin_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.request_followups (
    request_id uuid NOT NULL REFERENCES service_requests(id) ON DELETE CASCADE,
    day smallint NOT NULL CHECK (day IN (3, 7)),
    asked_at timestamptz NOT NULL DEFAULT now(),
    answer text CHECK (answer IN ('yes', 'no', 'looking')),
    provider_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
    answered_at timestamptz,
    PRIMARY KEY (request_id, day),
    CHECK ((answer IS NULL) = (answered_at IS NULL) AND (provider_id IS NULL OR answer = 'yes'))
);

-- 3. Direct access: read only, the buyer's own request and a provider's own
-- answers. Admins read everything for the metrics.
ALTER TABLE service_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE request_interests ENABLE ROW LEVEL SECURITY;
ALTER TABLE request_recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE request_followups ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON service_requests, request_interests, request_recommendations, request_followups FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON service_requests, request_interests, request_recommendations, request_followups TO authenticated;

CREATE POLICY "Own requests, or admins" ON service_requests FOR SELECT TO authenticated USING (buyer_id = auth.uid() OR is_platform_admin(auth.uid()));
CREATE POLICY "Own interest, or admins" ON request_interests FOR SELECT TO authenticated USING (provider_id = auth.uid() OR is_platform_admin(auth.uid()));
CREATE POLICY "Admins read recommendations" ON request_recommendations FOR SELECT TO authenticated USING (is_platform_admin(auth.uid()));
CREATE POLICY "Admins read follow-ups" ON request_followups FOR SELECT TO authenticated USING (is_platform_admin(auth.uid()));
CREATE POLICY "Require active MFA-valid session" ON service_requests AS RESTRICTIVE TO authenticated USING (is_session_allowed()) WITH CHECK (is_session_allowed());
CREATE POLICY "Require active MFA-valid session" ON request_interests AS RESTRICTIVE TO authenticated USING (is_session_allowed()) WITH CHECK (is_session_allowed());
CREATE POLICY "Require active MFA-valid session" ON request_recommendations AS RESTRICTIVE TO authenticated USING (is_session_allowed()) WITH CHECK (is_session_allowed());
CREATE POLICY "Require active MFA-valid session" ON request_followups AS RESTRICTIVE TO authenticated USING (is_session_allowed()) WITH CHECK (is_session_allowed());

-- 4. Gates. Internal.
-- Both ways, so the blocking that P8 adds to can_view_member() works here too.
CREATE FUNCTION public.can_meet(p_one uuid, p_other uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT p_one <> p_other AND can_view_member(p_one, p_other) AND can_view_member(p_other, p_one)
$$;
CREATE FUNCTION public.holds_badge(p_member uuid, p_league uuid, p_trade uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT EXISTS (SELECT FROM trade_badges WHERE group_id = p_league AND trade_id = p_trade AND user_id = p_member AND removed_at IS NULL)
$$;
-- Who gets a request from this buyer first. Null when the buyer holds the badge.
CREATE FUNCTION public.first_holder(p_buyer uuid, p_league uuid, p_trade uuid) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT user_id FROM trade_badges
    WHERE group_id = p_league AND trade_id = p_trade AND removed_at IS NULL AND can_meet(user_id, p_buyer)
$$;
-- Does a request reach this member once it is open to everyone? A badge covers
-- its whole league; everyone else needs the trade and the area. More areas count
-- only while the full profile is open.
CREATE FUNCTION public.request_reaches(p_member uuid, p_buyer uuid, p_league uuid, p_trade uuid, p_market uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT EXISTS (SELECT FROM business_profiles b JOIN group_members gm ON gm.user_id = b.user_id AND gm.group_id = p_league
        WHERE b.user_id = p_member AND b.intent IN ('offer', 'both')
          AND (holds_badge(p_member, p_league, p_trade)
            OR (b.trade_id = p_trade AND (b.market_id = p_market OR (is_full_profile_open(p_member)
                AND EXISTS (SELECT FROM business_areas a WHERE a.user_id = p_member AND a.market_id = p_market))))))
        AND can_meet(p_member, p_buyer)
$$;
CREATE FUNCTION public.request_providers(p_buyer uuid, p_league uuid, p_trade uuid, p_market uuid) RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT user_id FROM (SELECT user_id FROM business_profiles WHERE trade_id = p_trade
        UNION SELECT user_id FROM trade_badges WHERE group_id = p_league AND trade_id = p_trade AND removed_at IS NULL) candidate
    WHERE request_reaches(user_id, p_buyer, p_league, p_trade, p_market)
$$;
-- May this provider see and answer an open request at this moment?
CREATE FUNCTION public.can_answer_request(p_provider uuid, p_request uuid, p_now timestamptz DEFAULT now()) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT EXISTS (SELECT FROM service_requests r WHERE r.id = p_request AND r.status = 'open' AND r.closes_at > p_now
        AND CASE WHEN r.opens_at > p_now
            THEN r.badge_holder_id = p_provider AND holds_badge(p_provider, r.group_id, r.trade_id) AND can_meet(p_provider, r.buyer_id)
            ELSE request_reaches(p_provider, r.buyer_id, r.group_id, r.trade_id, r.market_id) END)
$$;
-- A provider who answered keeps the request, also after it closes.
CREATE FUNCTION public.can_see_request(p_provider uuid, p_request uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT can_answer_request(p_provider, p_request) OR EXISTS (SELECT FROM request_interests i JOIN service_requests r ON r.id = i.request_id
        WHERE i.request_id = p_request AND i.provider_id = p_provider AND i.withdrawn_at IS NULL AND can_meet(p_provider, r.buyer_id))
$$;

-- 5. Notices. They name the trade and the area, never the buyer or their words.
CREATE FUNCTION public.request_label(p_request uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT t.name || ' in ' || m.name FROM service_requests r JOIN trades t ON t.id = r.trade_id JOIN markets m ON m.id = r.market_id WHERE r.id = p_request
$$;
CREATE FUNCTION public.notify_request(p_user uuid, p_type notification_type, p_request uuid, p_title text, p_message text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
    INSERT INTO notifications (user_id, type, title, message, link)
    VALUES (p_user, p_type, left(p_title, 200), request_label(p_request) || '. ' || p_message, '/requests/' || p_request)
$$;
-- Tells the matching providers once per request. Someone who has not read the
-- last such notice of the past day gets that one updated instead of another.
CREATE FUNCTION public.announce_request(p_request uuid, p_now timestamptz DEFAULT now()) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE r service_requests; provider uuid; told integer := 0;
BEGIN
    UPDATE service_requests SET announced_at = p_now
        WHERE id = p_request AND announced_at IS NULL AND status = 'open' AND opens_at <= p_now RETURNING * INTO r;
    IF NOT FOUND THEN RETURN 0; END IF;
    FOR provider IN SELECT p FROM request_providers(r.buyer_id, r.group_id, r.trade_id, r.market_id) p
        WHERE p IS DISTINCT FROM r.badge_holder_id
          AND NOT EXISTS (SELECT FROM request_interests i WHERE i.request_id = r.id AND i.provider_id = p)
    LOOP
        UPDATE notifications SET title = 'New requests are open to you', message = 'See them all under For me.',
            link = '/requests?tab=for-me', created_at = now()
        WHERE id = (SELECT id FROM notifications WHERE user_id = provider AND type = 'request_open' AND NOT is_read
            AND created_at > now() - interval '1 day' ORDER BY created_at DESC LIMIT 1);
        IF NOT FOUND THEN
            PERFORM notify_request(provider, 'request_open', r.id, 'A request is open to you', 'Tap Interested if you can help.');
        END IF;
        told := told + 1;
    END LOOP;
    RETURN told;
END $$;

-- 6. No holder means open to everyone at once (document 17). When the badge is
-- removed or moves, or its holder is banned, the 24 hours end there and then,
-- for good. A new holder does not start another 24 hours.
CREATE FUNCTION public.release_requests(p_now timestamptz DEFAULT now()) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
    UPDATE service_requests SET opens_at = greatest(p_now, created_at)
    WHERE status = 'open' AND opens_at > p_now
      AND (badge_holder_id IS NULL OR NOT holds_badge(badge_holder_id, group_id, trade_id) OR NOT can_meet(badge_holder_id, buyer_id))
$$;
CREATE FUNCTION public.on_holder_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    PERFORM release_requests();
    RETURN NULL;
END $$;
CREATE TRIGGER release_requests AFTER INSERT OR UPDATE OR DELETE ON trade_badges
    FOR EACH STATEMENT EXECUTE FUNCTION on_holder_change();
CREATE TRIGGER release_requests AFTER UPDATE OF is_banned, ban_expires_at, member_status ON profiles
    FOR EACH ROW WHEN ((OLD.is_banned, OLD.ban_expires_at, OLD.member_status) IS DISTINCT FROM (NEW.is_banned, NEW.ban_expires_at, NEW.member_status))
    EXECUTE FUNCTION on_holder_change();
-- A buyer who leaves the league takes their open requests with them.
CREATE FUNCTION public.close_requests_on_leave() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    UPDATE service_requests SET status = 'closed', closed_at = now(), close_reason = 'left_league'
        WHERE buyer_id = OLD.user_id AND group_id = OLD.group_id AND status = 'open';
    RETURN NULL;
END $$;
CREATE TRIGGER close_requests_on_leave AFTER DELETE ON group_members FOR EACH ROW EXECUTE FUNCTION close_requests_on_leave();

-- 7. The buyer's side.
CREATE FUNCTION public.check_request_target(p_buyer uuid, p_league uuid, p_trade uuid, p_market uuid) RETURNS void
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE league groups;
BEGIN
    IF p_buyer IS NULL OR NOT is_session_allowed() THEN RAISE EXCEPTION 'Sign in to continue'; END IF;
    SELECT g.* INTO league FROM groups g JOIN group_members gm ON gm.group_id = g.id AND gm.user_id = p_buyer
        WHERE g.id = p_league AND g.kind = 'league';
    IF NOT FOUND THEN RAISE EXCEPTION 'Choose one of your leagues'; END IF;
    IF NOT EXISTS (SELECT FROM trades WHERE id = p_trade AND scope IN ('all', CASE WHEN league.slug = 'esmg' THEN 'esmg' ELSE 'regional' END))
    THEN RAISE EXCEPTION 'Choose a trade in this league'; END IF;
    IF NOT EXISTS (SELECT FROM markets WHERE id = p_market AND group_id = p_league) THEN RAISE EXCEPTION 'Choose an area in this league'; END IF;
END $$;

-- Shown before sending: the holder, and how many providers it reaches when open.
CREATE FUNCTION public.preview_request(p_league uuid, p_trade uuid, p_market uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    PERFORM check_request_target(auth.uid(), p_league, p_trade, p_market);
    RETURN jsonb_build_object(
        'holder', (SELECT jsonb_build_object('user_id', p.id, 'username', p.username, 'display_name', p.display_name, 'avatar_url', p.avatar_url)
            FROM profiles p WHERE p.id = first_holder(auth.uid(), p_league, p_trade)),
        'providers', (SELECT count(*) FROM request_providers(auth.uid(), p_league, p_trade, p_market)));
END $$;

-- p_first is the holder the buyer was shown, or null for none.
CREATE FUNCTION public.send_request(p_league uuid, p_trade uuid, p_market uuid, p_details text, p_first uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE actor uuid := auth.uid(); need text := btrim(p_details); holder uuid; made uuid;
BEGIN
    PERFORM check_request_target(actor, p_league, p_trade, p_market);
    IF need IS NULL OR length(need) < 10 THEN RAISE EXCEPTION 'Say what you need in a few words'; END IF;
    IF length(need) > 1000 THEN RAISE EXCEPTION 'Keep it to 1000 characters'; END IF;
    IF has_contact_details(need) THEN RAISE EXCEPTION 'Leave out phone numbers, emails and links. You choose who to contact'; END IF;
    -- One buyer at a time, so two requests sent together cannot both be the third.
    PERFORM pg_advisory_xact_lock(hashtextextended('service_requests:' || actor, 0));
    IF (SELECT count(*) FROM service_requests WHERE buyer_id = actor AND status = 'open' AND closes_at > now()) >= 3
    THEN RAISE EXCEPTION 'You have 3 open requests. Close one to send another'; END IF;
    IF (SELECT count(*) FROM service_requests WHERE buyer_id = actor AND created_at > now() - interval '1 day') >= 10
    THEN RAISE EXCEPTION 'You sent 10 requests today. Try again tomorrow'; END IF;
    -- Waits for an admin who is changing this league's badges right now.
    PERFORM FROM groups WHERE id = p_league FOR KEY SHARE;
    holder := first_holder(actor, p_league, p_trade);
    IF holder IS DISTINCT FROM p_first THEN RAISE EXCEPTION 'Who gets this first has just changed. Check it and send again'; END IF;
    INSERT INTO service_requests (buyer_id, group_id, trade_id, market_id, details, badge_holder_id, opens_at)
    VALUES (actor, p_league, p_trade, p_market, need, holder, CASE WHEN holder IS NULL THEN now() ELSE now() + interval '24 hours' END)
    RETURNING id INTO made;
    IF holder IS NULL THEN PERFORM announce_request(made);
    ELSE PERFORM notify_request(holder, 'request_routed', made, 'A new request for you', 'Only you see it for the first 24 hours.'); END IF;
    RETURN made;
END $$;

-- "With whom": someone who answered or was recommended. Anyone else is null.
CREATE FUNCTION public.check_request_contact(p_request uuid, p_member uuid) RETURNS void
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    IF p_member IS NOT NULL AND NOT EXISTS (SELECT FROM request_interests WHERE request_id = p_request AND provider_id = p_member)
        AND NOT EXISTS (SELECT FROM request_recommendations WHERE request_id = p_request AND member_id = p_member)
    THEN RAISE EXCEPTION 'Choose someone who answered this request'; END IF;
END $$;
CREATE FUNCTION public.answer_follow_up(p_request uuid, p_answer text, p_member uuid DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE asked smallint;
BEGIN
    PERFORM FROM service_requests WHERE id = p_request AND buyer_id = auth.uid() AND is_session_allowed() FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'This request is not available'; END IF;
    asked := open_follow_up(p_request);
    IF asked IS NULL THEN RAISE EXCEPTION 'There is no question to answer right now'; END IF;
    IF p_answer IS NULL OR p_answer NOT IN ('yes', 'no', 'looking') THEN RAISE EXCEPTION 'Choose an answer'; END IF;
    IF p_answer = 'yes' THEN PERFORM check_request_contact(p_request, p_member); END IF;
    UPDATE request_followups SET answer = p_answer, provider_id = CASE WHEN p_answer = 'yes' THEN p_member END, answered_at = now()
        WHERE request_id = p_request AND day = asked;
    IF p_answer = 'yes' THEN
        UPDATE service_requests SET connected_at = now(), connected_with = p_member WHERE id = p_request;
    END IF;
END $$;
-- The latest question still waiting. None once connected or closed by the buyer.
CREATE FUNCTION public.open_follow_up(p_request uuid) RETURNS smallint
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT f.day FROM request_followups f JOIN service_requests r ON r.id = f.request_id
    WHERE f.request_id = p_request AND f.answer IS NULL AND r.connected_at IS NULL AND (r.status = 'open' OR r.close_reason = 'expired')
      AND f.day = (SELECT max(day) FROM request_followups WHERE request_id = p_request)
$$;
CREATE FUNCTION public.close_request(p_request uuid, p_outcome text, p_member uuid DEFAULT NULL) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE r service_requests;
BEGIN
    SELECT * INTO r FROM service_requests WHERE id = p_request AND buyer_id = auth.uid() AND is_session_allowed() FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'This request is not available'; END IF;
    IF r.status = 'closed' THEN RAISE EXCEPTION 'This request is already closed'; END IF;
    IF p_outcome IS NULL OR p_outcome NOT IN ('connected', 'not_needed', 'no_match') THEN RAISE EXCEPTION 'Choose how it ended'; END IF;
    IF p_outcome = 'connected' THEN PERFORM check_request_contact(p_request, p_member); END IF;
    UPDATE service_requests SET status = 'closed', closed_at = now(), close_reason = p_outcome,
        connected_at = CASE WHEN p_outcome = 'connected' THEN coalesce(connected_at, now()) ELSE connected_at END,
        connected_with = CASE WHEN p_outcome = 'connected' THEN coalesce(p_member, connected_with) ELSE connected_with END
    WHERE id = p_request;
END $$;

-- 8. The provider's side. One message for "not yours" and "does not exist".
CREATE FUNCTION public.express_interest(p_request uuid, p_note text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE actor uuid := auth.uid(); line text := btrim(p_note); r service_requests; first_time boolean;
BEGIN
    IF actor IS NULL OR NOT is_session_allowed() THEN RAISE EXCEPTION 'Sign in to continue'; END IF;
    SELECT * INTO r FROM service_requests WHERE id = p_request FOR UPDATE;
    IF NOT FOUND OR NOT can_answer_request(actor, p_request) THEN RAISE EXCEPTION 'This request is not available'; END IF;
    IF coalesce(line, '') = '' THEN RAISE EXCEPTION 'Add a short note'; END IF;
    IF length(line) > 300 THEN RAISE EXCEPTION 'Keep the note to 300 characters'; END IF;
    IF line ~* '(https?://|www\.)' AND NOT can_have_website(actor) THEN RAISE EXCEPTION 'Leave links out of the note'; END IF;
    first_time := NOT EXISTS (SELECT FROM request_interests WHERE request_id = p_request AND provider_id = actor);
    INSERT INTO request_interests (request_id, provider_id, note) VALUES (p_request, actor, line)
        ON CONFLICT (request_id, provider_id) DO UPDATE SET note = excluded.note, withdrawn_at = NULL;
    UPDATE service_requests SET first_interest_at = coalesce(first_interest_at, now()) WHERE id = p_request;
    -- Tier 3 for the buyer (docs/DESIGN.md §7.1), once per request, on whichever screen they open next.
    IF r.first_interest_at IS NULL THEN
        PERFORM queue_milestone(r.buyer_id, (SELECT display_name FROM profiles WHERE id = actor) || ' is interested', request_label(p_request));
    END IF;
    -- Changing the note, or coming back after withdrawing, does not notify again.
    IF first_time THEN
        PERFORM notify_request(r.buyer_id, 'request_interest', p_request, (SELECT display_name FROM profiles WHERE id = actor) || ' is interested', 'Read the note and choose who to contact.');
    END IF;
END $$;
CREATE FUNCTION public.withdraw_interest(p_request uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    IF auth.uid() IS NULL OR NOT is_session_allowed() THEN RAISE EXCEPTION 'Sign in to continue'; END IF;
    UPDATE request_interests i SET withdrawn_at = now() FROM service_requests r
        WHERE i.request_id = p_request AND i.provider_id = auth.uid() AND i.withdrawn_at IS NULL AND r.id = i.request_id AND r.status = 'open';
    IF NOT FOUND THEN RAISE EXCEPTION 'This request is not available'; END IF;
END $$;

-- 9. Reading. What everyone who may see a request sees of it.
CREATE FUNCTION public.request_base(p_request uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT jsonb_build_object('id', r.id, 'league', g.name, 'trade', t.name, 'area', m.name, 'details', r.details,
        'status', CASE WHEN r.status = 'open' AND r.closes_at > now() THEN 'open' ELSE 'closed' END,
        'with_holder', r.status = 'open' AND r.opens_at > now(),
        'created_at', r.created_at, 'opens_at', r.opens_at, 'closes_at', r.closes_at)
    FROM service_requests r JOIN groups g ON g.id = r.group_id JOIN trades t ON t.id = r.trade_id JOIN markets m ON m.id = r.market_id
    WHERE r.id = p_request
$$;
-- A provider's directory card with their contact methods, as the viewer may see
-- them. Null when the viewer may not see the member.
CREATE FUNCTION public.request_member_card(p_viewer uuid, p_member uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT jsonb_build_object('user_id', l.user_id, 'username', l.username, 'display_name', l.display_name, 'avatar_url', l.avatar_url,
        'trade', l.trade, 'area', l.area, 'headline', l.headline, 'full_profile', l.full_profile, 'verified', l.verified,
        'invited', l.invited, 'invited_by', l.invited_by, 'badges', l.badges,
        'saved', EXISTS (SELECT FROM saved_contacts s WHERE s.owner_id = p_viewer AND s.contact_id = p_member),
        'contacts', CASE WHEN can_view_contacts(p_viewer, p_member) THEN (SELECT jsonb_build_object('phone', c.phone, 'email', c.email,
            'whatsapp', c.whatsapp, 'messenger', c.messenger) FROM contact_methods c WHERE c.user_id = p_member) END)
    FROM member_listings l WHERE l.user_id = p_member AND can_view_member(p_viewer, p_member)
$$;
-- The buyer's page and the admin's list. p_viewer is the one who is reading.
CREATE FUNCTION public.request_for_buyer(p_viewer uuid, p_request uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT request_base(r.id) || jsonb_build_object('role', 'buyer',
        'holder', (SELECT jsonb_build_object('username', p.username, 'display_name', p.display_name, 'avatar_url', p.avatar_url)
            FROM profiles p WHERE p.id = r.badge_holder_id AND can_view_member(p_viewer, p.id)),
        'interested', (SELECT coalesce(jsonb_agg(card || jsonb_build_object('note', i.note, 'interested_at', i.created_at) ORDER BY i.created_at), '[]')
            FROM request_interests i CROSS JOIN LATERAL request_member_card(p_viewer, i.provider_id) card
            WHERE i.request_id = r.id AND i.withdrawn_at IS NULL AND card IS NOT NULL),
        'recommendation', (SELECT card || jsonb_build_object('recommended_by', a.display_name, 'recommended_at', x.created_at)
            FROM request_recommendations x LEFT JOIN profiles a ON a.id = x.admin_id CROSS JOIN LATERAL request_member_card(p_viewer, x.member_id) card
            WHERE x.request_id = r.id),
        'follow_up', open_follow_up(r.id), 'closed_at', r.closed_at,
        'close_reason', CASE WHEN r.status = 'closed' THEN r.close_reason WHEN r.closes_at <= now() THEN 'expired' END,
        'connected', r.connected_at IS NOT NULL, 'connected_with', (SELECT display_name FROM profiles WHERE id = r.connected_with))
    FROM service_requests r WHERE r.id = p_request
$$;
-- The buyer is a name and a photo here. No id, username or contact method.
CREATE FUNCTION public.request_for_provider(p_viewer uuid, p_request uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT request_base(r.id) || jsonb_build_object('role', 'provider', 'can_answer', can_answer_request(p_viewer, r.id),
        'buyer', jsonb_build_object('display_name', p.display_name, 'avatar_url', p.avatar_url),
        'my_interest', (SELECT jsonb_build_object('note', i.note, 'created_at', i.created_at) FROM request_interests i
            WHERE i.request_id = r.id AND i.provider_id = p_viewer AND i.withdrawn_at IS NULL))
    FROM service_requests r JOIN profiles p ON p.id = r.buyer_id WHERE r.id = p_request
$$;

CREATE FUNCTION public.my_requests() RETURNS SETOF jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT request_for_buyer(auth.uid(), r.id) FROM service_requests r WHERE r.buyer_id = auth.uid() AND is_session_allowed()
    ORDER BY (r.status = 'open' AND r.closes_at > now()) DESC, r.created_at DESC LIMIT 50
$$;
CREATE FUNCTION public.requests_for_me() RETURNS SETOF jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT request_for_provider(auth.uid(), r.id) FROM service_requests r
    WHERE auth.uid() IS NOT NULL AND is_session_allowed()
      AND (r.status = 'open' OR EXISTS (SELECT FROM request_interests i WHERE i.request_id = r.id AND i.provider_id = auth.uid()))
      AND can_see_request(auth.uid(), r.id)
    ORDER BY (r.status = 'open' AND r.closes_at > now()) DESC, r.opens_at > now() DESC, r.created_at DESC LIMIT 100
$$;
-- The deep link. Null for everyone who may not see it, and for a wrong id.
CREATE FUNCTION public.get_request(p_request uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT CASE WHEN auth.uid() IS NULL OR NOT is_session_allowed() THEN NULL
        WHEN EXISTS (SELECT FROM service_requests WHERE id = p_request AND buyer_id = auth.uid()) THEN request_for_buyer(auth.uid(), p_request)
        WHEN can_see_request(auth.uid(), p_request) THEN request_for_provider(auth.uid(), p_request) END
$$;

-- 10. Admins.
CREATE FUNCTION public.admin_requests(p_status text DEFAULT NULL, p_league uuid DEFAULT NULL, p_trade uuid DEFAULT NULL,
    p_limit integer DEFAULT 20, p_offset integer DEFAULT 0) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    IF auth.uid() IS NULL OR NOT is_platform_admin(auth.uid()) THEN RAISE EXCEPTION 'Admin required'; END IF;
    RETURN (WITH matching AS (
        SELECT r.id, r.created_at, r.buyer_id, r.trade_id, r.market_id FROM service_requests r
        CROSS JOIN LATERAL (SELECT r.status = 'open' AND r.closes_at > now() AS live) s
        WHERE (p_league IS NULL OR r.group_id = p_league) AND (p_trade IS NULL OR r.trade_id = p_trade)
          AND CASE p_status WHEN 'holder' THEN s.live AND r.opens_at > now() WHEN 'open' THEN s.live AND r.opens_at <= now()
                WHEN 'waiting' THEN s.live AND NOT EXISTS (SELECT FROM request_interests i WHERE i.request_id = r.id AND i.withdrawn_at IS NULL)
                WHEN 'closed' THEN NOT s.live ELSE true END
    ), page AS (SELECT * FROM matching ORDER BY created_at DESC, id LIMIT least(greatest(coalesce(p_limit, 20), 1), 50) OFFSET greatest(coalesce(p_offset, 0), 0))
    SELECT jsonb_build_object('total', (SELECT count(*) FROM matching), 'rows', coalesce(jsonb_agg(request_for_buyer(auth.uid(), page.id)
        || jsonb_build_object('role', 'admin', 'trade_id', page.trade_id, 'market_id', page.market_id,
            'buyer', jsonb_build_object('user_id', b.id, 'username', b.username, 'display_name', b.display_name, 'avatar_url', b.avatar_url),
            'follow_ups', (SELECT coalesce(jsonb_agg(jsonb_build_object('day', f.day, 'answer', f.answer) ORDER BY f.day), '[]')
                FROM request_followups f WHERE f.request_id = page.id))
        ORDER BY page.created_at DESC, page.id), '[]')) FROM page JOIN profiles b ON b.id = page.buyer_id);
END $$;
-- One recommendation per request; a null member takes it back. It tells the
-- buyer only: the recommended member sees the request only by the usual rules.
CREATE FUNCTION public.recommend_member(p_request uuid, p_member uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE actor uuid := auth.uid(); r service_requests;
BEGIN
    IF actor IS NULL OR NOT is_platform_admin(actor) THEN RAISE EXCEPTION 'Admin required'; END IF;
    SELECT * INTO r FROM service_requests WHERE id = p_request FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'This request is not available'; END IF;
    IF r.status = 'closed' OR r.closes_at <= now() THEN RAISE EXCEPTION 'This request is closed'; END IF;
    IF p_member IS NULL THEN DELETE FROM request_recommendations WHERE request_id = p_request; RETURN; END IF;
    IF NOT can_meet(p_member, r.buyer_id) OR NOT EXISTS (SELECT FROM business_profiles WHERE user_id = p_member AND intent IN ('offer', 'both'))
    THEN RAISE EXCEPTION 'Choose a member who offers services'; END IF;
    IF EXISTS (SELECT FROM request_recommendations WHERE request_id = p_request AND member_id = p_member) THEN RETURN; END IF;
    INSERT INTO request_recommendations (request_id, member_id, admin_id) VALUES (p_request, p_member, actor)
        ON CONFLICT (request_id) DO UPDATE SET member_id = excluded.member_id, admin_id = excluded.admin_id, created_at = now();
    PERFORM notify_request(r.buyer_id, 'request_recommendation', p_request, (SELECT a.display_name || ' recommends ' || m.display_name
        FROM profiles a, profiles m WHERE a.id = actor AND m.id = p_member), 'Open it to see how to reach them.');
END $$;

-- 11. The job: every five minutes, safe to run twice, and safe to run late.
CREATE FUNCTION public.run_request_jobs(p_now timestamptz DEFAULT now()) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE r record; d integer; done integer := 0;
BEGIN
    PERFORM pg_advisory_xact_lock(hashtextextended('request_jobs', 0));
    FOR r IN UPDATE service_requests SET status = 'closed', closed_at = p_now, close_reason = 'expired'
        WHERE status = 'open' AND closes_at <= p_now RETURNING id, buyer_id LOOP
        PERFORM notify_request(r.buyer_id, 'request_follow_up', r.id, 'Your request is closed', 'It was open for 14 days. Send a new one if you still need someone.');
        done := done + 1;
    END LOOP;
    PERFORM release_requests(p_now);
    FOR r IN SELECT id FROM service_requests WHERE status = 'open' AND opens_at <= p_now AND announced_at IS NULL ORDER BY opens_at LOOP
        PERFORM announce_request(r.id, p_now);
        done := done + 1;
    END LOOP;
    FOREACH d IN ARRAY ARRAY[7, 3] LOOP
        FOR r IN INSERT INTO request_followups AS f (request_id, day, asked_at)
            SELECT q.id, d, p_now FROM service_requests q WHERE q.status = 'open' AND q.connected_at IS NULL
              AND q.created_at + make_interval(days => d) <= p_now
              AND NOT EXISTS (SELECT FROM request_followups x WHERE x.request_id = q.id AND x.day >= d)
            RETURNING f.request_id AS id LOOP
            PERFORM notify_request((SELECT buyer_id FROM service_requests WHERE id = r.id), 'request_follow_up', r.id, 'Have you talked to anyone?', 'One tap to answer.');
            done := done + 1;
        END LOOP;
    END LOOP;
    RETURN done;
END $$;

-- 12. Who may call what.
REVOKE ALL ON FUNCTION has_contact_details, can_meet, holds_badge, first_holder, request_reaches, request_providers, can_answer_request, can_see_request,
    request_label, notify_request, announce_request, release_requests, on_holder_change, close_requests_on_leave, check_request_target,
    preview_request, send_request, check_request_contact, answer_follow_up, open_follow_up, close_request, express_interest, withdraw_interest,
    request_base, request_member_card, request_for_buyer, request_for_provider, my_requests, requests_for_me, get_request,
    admin_requests, recommend_member, run_request_jobs FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION preview_request, send_request, answer_follow_up, close_request, express_interest, withdraw_interest,
    my_requests, requests_for_me, get_request, admin_requests, recommend_member TO authenticated;

SELECT cron.schedule('powerbase-requests', '*/5 * * * *', 'SELECT public.run_request_jobs()');
