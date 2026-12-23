-- P10: who reads and changes whose rows. Every kind of account against every table the
-- API offers: reading, changing, deleting, and adding a row in someone else's name.
-- Run after a local reset (scripts/dev/db-test.sh). Everything rolls back.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT no_plan();
CREATE FUNCTION pg_temp.id(p_name text) RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER AS $$ SELECT id FROM public.profiles WHERE username = p_name $$;
-- An account as the API sees it. '' is a visitor without one.
CREATE FUNCTION pg_temp.become(p_name text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    PERFORM set_config('request.jwt.claims', CASE WHEN p_name = '' THEN '' ELSE json_build_object('sub', pg_temp.id(p_name), 'role', 'authenticated', 'aal', 'aal1')::text END, true),
        set_config('request.jwt.claim.sub', CASE WHEN p_name = '' THEN '' ELSE pg_temp.id(p_name)::text END, true);
END $$;

-- 1. The people -------------------------------------------------------------------------
-- maya: a member   leo: blocked by maya   arif: badge holder   noah: runs a league
-- omar: moderator  sara: admin            powerbase_admin: the owner
-- jules: waiting   rory: declined         ben: removed         rosa: second step missing
UPDATE profiles SET member_status = 'declined' WHERE username = 'rory';
UPDATE profiles SET is_banned = true, ban_reason = 'Only for him', banned_by = pg_temp.id('sara'), banned_at = now() WHERE username = 'ben';
UPDATE profiles SET role = 'moderator' WHERE username = 'omar';
INSERT INTO auth.mfa_factors (id, user_id, friendly_name, factor_type, status, created_at, updated_at, secret) VALUES (gen_random_uuid(), pg_temp.id('rosa'), 'phone', 'totp', 'verified', now(), now(), 'x');
INSERT INTO group_members (group_id, user_id, role) SELECT id, pg_temp.id('noah'), 'moderator' FROM groups WHERE slug = 'sflbl' ON CONFLICT (group_id, user_id) DO UPDATE SET role = 'moderator';
INSERT INTO member_blocks (blocker_id, blocked_id) VALUES (pg_temp.id('maya'), pg_temp.id('leo'));

-- 2. The tables --------------------------------------------------------------------------
-- owner: whose row it is. admins: they may read it too. Tables without an owner are the admins'.
CREATE TEMP TABLE private_tables (name text PRIMARY KEY, owner text, admins boolean);
INSERT INTO private_tables VALUES
    ('achievements', 'user_id', true), ('announcement_dismissals', 'user_id', false), ('applications', 'user_id', true), ('business_areas', 'user_id', false), ('business_profiles', 'user_id', false),
    ('checklist_progress', 'user_id', true), ('contact_methods', 'user_id', false), ('device_tokens', 'user_id', false), ('full_profile_unlocks', 'user_id', false), ('lesson_completions', 'user_id', false),
    ('member_blocks', 'blocker_id', false), ('member_streaks', 'user_id', true), ('messages', 'sender_id, recipient_id', false), ('notification_preferences', 'user_id', false), ('notifications', 'user_id', false),
    ('point_activities', 'user_id', true), ('point_reports', 'user_id', true), ('push_muted', 'user_id', false), ('request_interests', 'provider_id', true), ('reward_inbox', 'user_id', false), ('saved_contacts', 'owner_id', false),
    ('service_requests', 'buyer_id', true), ('week_one_checks', 'user_id', true), ('weekly_standings', 'user_id', true), ('stripe_customers', 'user_id', false), ('stripe_subscriptions', 'user_id', false),
    ('blocked_words', NULL, true), ('invites', NULL, true), ('library_guide_versions', NULL, true), ('member_verifications', NULL, true), ('moderation_log', NULL, true), ('points_admin_log', NULL, true), ('qr_sources', NULL, true),
    ('request_followups', NULL, true), ('request_recommendations', NULL, true), ('streak_restores', NULL, true), ('trade_badges', NULL, true), ('week_one_actions', NULL, true);
CREATE TEMP TABLE shared_tables (name text PRIMARY KEY);
INSERT INTO shared_tables VALUES ('announcements'), ('assets'), ('categories'), ('closed_weeks'), ('comment_votes'), ('comments'), ('event_attendees'), ('events'), ('follows'), ('group_assets'), ('group_members'), ('groups'),
    ('leaderboard_all_time'), ('leaderboard_entries'), ('leaderboard_weekly'), ('library_guides'), ('markets'), ('modules'), ('posts'), ('profiles'), ('reactions'), ('recordings'), ('site_settings'), ('trades'),
    -- Roost features that are switched off: nobody but the admins gets past their switch.
    ('activation_products'), ('activation_requests'), ('activation_usage'), ('feature_request_comments'), ('feature_requests'), ('live_session_messages'), ('live_session_rsvps'), ('live_sessions'),
    ('showcase_images'), ('showcase_reviews'), ('showcase_tag_relations'), ('showcase_tags'), ('showcases');
SELECT is((SELECT string_agg(c.relname, ', ') FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND relkind IN ('r', 'p', 'v', 'm') AND has_any_column_privilege('authenticated', oid, 'select')
    AND c.relname NOT IN (SELECT name FROM private_tables UNION SELECT name FROM shared_tables)), NULL, 'every table members can read is known as private or shared');

-- Something of Ella's or Ben's in each private table, so that there is something to find.
INSERT INTO announcement_dismissals (announcement_id, user_id) SELECT id, pg_temp.id('ella') FROM announcements LIMIT 1;
INSERT INTO lesson_completions (user_id, recording_id, module_id) SELECT pg_temp.id('ella'), id, module_id FROM recordings WHERE module_id IS NOT NULL LIMIT 1;
INSERT INTO device_tokens (token, user_id, platform) VALUES ('ExpoPushToken[p10-ella]', pg_temp.id('ella'), 'ios');
INSERT INTO notification_preferences (user_id) VALUES (pg_temp.id('ella')) ON CONFLICT DO NOTHING;
INSERT INTO push_muted (user_id, topic) VALUES (pg_temp.id('ella'), 'streak');
INSERT INTO saved_contacts (owner_id, contact_id, note) VALUES (pg_temp.id('ella'), pg_temp.id('imani'), 'Knows a good roofer') ON CONFLICT DO NOTHING;
INSERT INTO messages (sender_id, recipient_id, content) VALUES (pg_temp.id('ella'), pg_temp.id('imani'), 'Between the two of us');
INSERT INTO contact_methods (user_id, phone) VALUES (pg_temp.id('ella'), '+1 305 555 0100') ON CONFLICT DO NOTHING;
INSERT INTO business_profiles (user_id) VALUES (pg_temp.id('ella')) ON CONFLICT DO NOTHING;
INSERT INTO reward_inbox (user_id, kind, key) VALUES (pg_temp.id('ella'), 'milestone', 'p10');
INSERT INTO streak_restores (user_id, day) VALUES (pg_temp.id('ella'), current_date - 3) ON CONFLICT DO NOTHING;
INSERT INTO week_one_actions (user_id, action, note, admin_id) VALUES (pg_temp.id('ella'), 'kept', 'Doing well', pg_temp.id('sara'));
INSERT INTO service_requests (id, buyer_id, group_id, trade_id, market_id, details) SELECT 'd1000000-0000-4000-8000-000000000001', pg_temp.id('ella'), g.id, t.id, m.id, 'A film about my bakery.' FROM groups g, trades t, markets m
    WHERE g.slug = 'sflbl' AND t.name = 'Videographer' AND m.name = 'Miami';
INSERT INTO request_interests (request_id, provider_id, note) VALUES ('d1000000-0000-4000-8000-000000000001', pg_temp.id('imani'), 'I can do that');
INSERT INTO request_followups (request_id, day) VALUES ('d1000000-0000-4000-8000-000000000001', 3);
INSERT INTO request_recommendations (request_id, member_id, admin_id) VALUES ('d1000000-0000-4000-8000-000000000001', pg_temp.id('imani'), pg_temp.id('sara'));
INSERT INTO stripe_customers (stripe_customer_id, user_id, email) VALUES ('cus_p10', pg_temp.id('ella'), 'ella@example.test');
INSERT INTO stripe_subscriptions (stripe_subscription_id, stripe_customer_id, user_id, stripe_price_id) VALUES ('sub_p10', 'cus_p10', pg_temp.id('ella'), 'price');
INSERT INTO assets (filename, file_url, storage_key, asset_type, uploaded_by, message_id) SELECT 'secret.jpg', 'private:users/ella/m.jpg', 'users/ella/m.jpg', 'image', pg_temp.id('ella'), id FROM messages WHERE content = 'Between the two of us';
INSERT INTO point_reports (user_id, message) VALUES (pg_temp.id('ella'), 'Something is wrong here');

-- How many rows someone finds that are not their own. Runs as that account.
CREATE FUNCTION pg_temp.foreign_rows(p_table text) RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE n bigint; own text := (SELECT owner FROM private_tables WHERE name = p_table);
BEGIN
    EXECUTE format('SELECT count(*) FROM public.%I t WHERE %s', p_table, CASE WHEN own IS NULL THEN 'true' ELSE format('auth.uid() IS NULL OR auth.uid() NOT IN (%s)', own) END) INTO n;
    RETURN n;
END $$;
CREATE FUNCTION pg_temp.finds(p_who text, p_admin boolean DEFAULT false) RETURNS text LANGUAGE plpgsql AS $$
DECLARE t record; found text[] := '{}';
BEGIN
    PERFORM pg_temp.become(p_who);
    SET LOCAL ROLE authenticated;
    FOR t IN SELECT name FROM private_tables WHERE NOT (p_admin AND admins) ORDER BY name LOOP IF pg_temp.foreign_rows(t.name) > 0 THEN found := found || t.name; END IF; END LOOP;
    RESET ROLE;
    RETURN array_to_string(found, ', ');
END $$;
GRANT SELECT ON private_tables, shared_tables TO authenticated, anon;
SELECT pg_temp.become('');
SELECT is((SELECT string_agg(name, ', ' ORDER BY name) FROM private_tables WHERE pg_temp.foreign_rows(name) = 0), NULL, 'every private table has a row of someone else, so the next tests can fail');
SELECT is(pg_temp.finds('maya'), '', 'a member finds nothing private of anyone else');
SELECT is(pg_temp.finds('leo'), '', 'nor does someone she blocked');
SELECT is(pg_temp.finds('arif'), '', 'nor a badge holder');
SELECT is(pg_temp.finds('noah'), '', 'nor the manager of a league');
SELECT is(pg_temp.finds('omar'), '', 'nor a moderator');
SELECT is(pg_temp.finds('sara', true), '', 'an admin finds no chats, contacts, notes, alerts, phones or blocks of members');
SELECT is(pg_temp.finds('powerbase_admin', true), '', 'and neither does the owner');

-- 3. Accounts that may not use the app ------------------------------------------------------
CREATE FUNCTION pg_temp.sees(p_who text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE t record; n bigint; found text[] := '{}';
BEGIN
    PERFORM pg_temp.become(p_who);
    FOR t IN SELECT relname AS name FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r', 'p', 'v', 'm') AND has_any_column_privilege(CASE p_who WHEN '' THEN 'anon' ELSE 'authenticated' END, oid, 'select') ORDER BY 1 LOOP
        BEGIN
            IF p_who = '' THEN SET LOCAL ROLE anon; ELSE SET LOCAL ROLE authenticated; END IF;
            EXECUTE format('SELECT count(*) FROM public.%I', t.name) INTO n;
            RESET ROLE;
        EXCEPTION WHEN insufficient_privilege THEN RESET ROLE; n := 0; END; -- a rule asks something a visitor may not ask
        IF n > 0 THEN found := found || (t.name || ' ' || n); END IF;
    END LOOP;
    RETURN array_to_string(found, ', ');
END $$;
SELECT is(pg_temp.sees(''), 'site_settings ' || (SELECT count(*) FROM site_settings), 'a visitor reads the name of the site and nothing else');
SELECT is(pg_temp.sees('jules'), 'applications 1, library_guides 2, profiles 1', 'someone who waits: their application, two guides, themselves');
SELECT is(pg_temp.sees('rory'), 'applications 1, profiles 1', 'someone declined: their application and themselves');
SELECT is(pg_temp.sees('ben'), 'profiles 1', 'someone removed: themselves');
SELECT is(pg_temp.sees('rosa'), 'profiles 1', 'without the second step: themselves, although the profile does not know about it');

-- 4. Changing and deleting ----------------------------------------------------------------------
-- Tries every table and takes each change back. Returns the tables where rows changed.
CREATE FUNCTION pg_temp.changes(p_who text, p_foreign boolean) RETURNS text LANGUAGE plpgsql AS $$
DECLARE t record; n bigint; done text[] := '{}'; role text := CASE p_who WHEN '' THEN 'anon' ELSE 'authenticated' END; what text; own text;
BEGIN
    PERFORM pg_temp.become(p_who);
    FOR t IN SELECT c.oid, c.relname AS name, (SELECT attname FROM pg_attribute WHERE attrelid = c.oid AND attnum > 0 AND NOT attisdropped AND has_column_privilege(role, c.oid, attnum, 'update') ORDER BY attnum LIMIT 1) AS col
        FROM pg_class c WHERE relnamespace = 'public'::regnamespace AND relkind = 'r' ORDER BY 2 LOOP
        FOREACH what IN ARRAY ARRAY['change', 'delete'] LOOP
            CONTINUE WHEN what = 'change' AND t.col IS NULL OR what = 'delete' AND NOT has_table_privilege(role, t.oid, 'delete');
            own := (SELECT owner FROM private_tables WHERE name = t.name);
            CONTINUE WHEN p_foreign AND own IS NULL;
            BEGIN
                EXECUTE format('SET LOCAL ROLE %I', role);
                EXECUTE format(CASE what WHEN 'change' THEN 'WITH x AS (UPDATE public.%1$I SET %2$I = %2$I WHERE %3$s RETURNING 1) SELECT count(*) FROM x' ELSE 'WITH x AS (DELETE FROM public.%1$I WHERE %3$s RETURNING 1) SELECT count(*) FROM x' END,
                    t.name, t.col, CASE WHEN p_foreign THEN format('auth.uid() NOT IN (%s)', own) ELSE 'true' END) INTO n;
                RAISE EXCEPTION 'rows %', n USING ERRCODE = 'P9999';
            EXCEPTION WHEN SQLSTATE 'P9999' THEN RESET ROLE; IF SQLERRM <> 'rows 0' THEN done := done || (what || ' ' || t.name); END IF;
                WHEN insufficient_privilege OR raise_exception THEN RESET ROLE; END;
        END LOOP;
    END LOOP;
    RETURN array_to_string(done, ', ');
END $$;
SELECT is(pg_temp.changes(who, false), '', coalesce(nullif(who, ''), 'a visitor') || ' changes and deletes nothing') FROM unnest(ARRAY['', 'jules', 'rory', 'ben', 'rosa']) who;
SELECT is(pg_temp.changes(who, true), '', who || ' changes and deletes nothing private of others') FROM unnest(ARRAY['maya', 'leo', 'arif', 'noah', 'omar', 'sara']) who;

-- 5. A row in someone else's name ------------------------------------------------------------------
INSERT INTO reactions (user_id, reactable_type, reactable_id) SELECT pg_temp.id('ella'), 'post', id FROM posts LIMIT 1;
INSERT INTO comment_votes (user_id, comment_id, vote_type) SELECT pg_temp.id('ella'), id, 'up' FROM comments LIMIT 1;
INSERT INTO follows (follower_id, following_id) VALUES (pg_temp.id('ella'), pg_temp.id('imani')) ON CONFLICT DO NOTHING;
INSERT INTO event_attendees (event_id, user_id) SELECT id, pg_temp.id('ella') FROM events ON CONFLICT DO NOTHING;
CREATE TEMP TABLE written_by (name text, writer text);
INSERT INTO written_by VALUES ('posts', 'author_id'), ('comments', 'author_id'), ('messages', 'sender_id'), ('reactions', 'user_id'), ('comment_votes', 'user_id'), ('follows', 'follower_id'), ('event_attendees', 'user_id'),
    ('group_members', 'user_id'), ('assets', 'uploaded_by'), ('lesson_completions', 'user_id'), ('announcement_dismissals', 'user_id'), ('notification_preferences', 'user_id'), ('push_muted', 'user_id');
CREATE FUNCTION pg_temp.forge(p_who text, p_table text, p_writer text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE copy jsonb;
BEGIN
    EXECUTE format('SELECT to_jsonb(t) FROM public.%I t WHERE %I = pg_temp.id(''ella'') LIMIT 1', p_table, p_writer) INTO copy;
    IF copy IS NULL THEN RETURN 'nothing to copy'; END IF;
    IF copy ? 'id' THEN copy := copy || jsonb_build_object('id', gen_random_uuid()); END IF;
    PERFORM pg_temp.become(p_who);
    SET LOCAL ROLE authenticated;
    EXECUTE format('INSERT INTO public.%1$I SELECT * FROM jsonb_populate_record(NULL::public.%1$I, $1)', p_table) USING copy;
    RESET ROLE;
    RETURN 'stored';
EXCEPTION WHEN insufficient_privilege OR raise_exception THEN RESET ROLE; RETURN 'refused';
END $$;
SELECT is(pg_temp.forge(who, name, writer), 'refused', who || ' cannot add to ' || name || ' as Ella') FROM written_by, unnest(ARRAY['maya', 'omar', 'rosa']) who;
SELECT is((SELECT string_agg(c.relname, ', ' ORDER BY c.relname) FROM pg_class c WHERE relnamespace = 'public'::regnamespace AND relkind = 'r' AND has_table_privilege('authenticated', oid, 'insert') AND relname NOT IN (SELECT name FROM written_by)),
    'activation_products, activation_requests, activation_usage, announcements, blocked_words, categories, events, feature_request_comments, feature_requests, group_assets, groups, live_session_messages, live_session_rsvps, live_sessions, markets, modules, profiles, recordings, showcase_images, showcase_reviews, showcase_tag_relations, showcase_tags, showcases, site_settings, stripe_customers, stripe_subscriptions, trades',
    'the other tables with a right to add belong to managers, admins or hidden features');

-- 6. Those tables, tried with a member's own name -----------------------------------------------------
SELECT pg_temp.become('maya');
SET LOCAL ROLE authenticated;
SELECT throws_ok(command, '42501', NULL, 'refused: ' || left(command, 60)) FROM (VALUES
    ($$INSERT INTO announcements (title, content, created_by) VALUES ('Free', 'Money', auth.uid())$$), ($$INSERT INTO groups (name, slug, created_by) VALUES ('Mine', 'mine', auth.uid())$$),
    ($$INSERT INTO categories (name, slug) VALUES ('Mine', 'mine')$$), ($$INSERT INTO events (title, start_time, end_time, created_by) VALUES ('Party', now(), now() + interval '1 hour', auth.uid())$$),
    ($$INSERT INTO blocked_words (word) VALUES ('hello')$$), ($$INSERT INTO site_settings (key, value) VALUES ('own_hosts2', 'evil.test')$$), ($$INSERT INTO trades (name, scope) VALUES ('Mine', 'all')$$),
    ($$INSERT INTO markets (name, group_id) SELECT 'Mine', id FROM groups LIMIT 1$$), ($$INSERT INTO modules (group_id, title, created_by) SELECT id, 'Mine', auth.uid() FROM groups LIMIT 1$$),
    ($$INSERT INTO recordings (group_id, title, published_by) SELECT id, 'Mine', auth.uid() FROM groups LIMIT 1$$), ($$INSERT INTO stripe_customers (stripe_customer_id, user_id) VALUES ('cus_me', auth.uid())$$),
    ($$INSERT INTO stripe_subscriptions (stripe_subscription_id, user_id) VALUES ('sub_me', auth.uid())$$), ($$INSERT INTO profiles (id, username, display_name) VALUES (gen_random_uuid(), 'second_me', 'Me')$$),
    ($$INSERT INTO activation_products (name, slug) VALUES ('p', 'p')$$), ($$INSERT INTO activation_requests (user_id, product_id, wp_password) VALUES (auth.uid(), gen_random_uuid(), 'x')$$),
    ($$INSERT INTO feature_requests (title, description, author_id) VALUES ('A new idea', 'Something that is long enough', auth.uid())$$), ($$INSERT INTO showcase_tags (name, slug) VALUES ('mine', 'mine')$$),
    ($$INSERT INTO live_sessions (title, created_by) VALUES ('Live', auth.uid())$$),
    ($$INSERT INTO point_activities (user_id, points, action_type) VALUES (auth.uid(), 500, 'manual_adjustment')$$), ($$INSERT INTO achievements (user_id, key) VALUES (auth.uid(), 'streak_30')$$),
    ($$INSERT INTO full_profile_unlocks (user_id) VALUES (auth.uid())$$), ($$INSERT INTO trade_badges (group_id, trade_id, user_id) SELECT g.id, t.id, auth.uid() FROM groups g, trades t LIMIT 1$$),
    ($$INSERT INTO checklist_progress (user_id, step_key) VALUES (auth.uid(), 'read_rules')$$), ($$INSERT INTO group_members (group_id, user_id, role) SELECT id, auth.uid(), 'admin' FROM groups WHERE slug = 'mibl'$$)
) v(command);
SELECT throws_like($$ UPDATE profiles SET role = 'superadmin' WHERE id = auth.uid() $$, 'Only superadmins%', 'nobody promotes themselves');
SELECT throws_like($$ UPDATE profiles SET membership_type = 'premium' WHERE id = auth.uid() $$, 'Membership type%', 'or buys a tier');
SELECT throws_like($$ UPDATE profiles SET two_factor_enabled = true WHERE id = auth.uid() $$, '2FA status%', 'or changes the note about the second step');
RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
