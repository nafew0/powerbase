-- P8: blocking, hidden content and the read rules. Run after a local reset
-- (scripts/dev/db-test.sh). Everything rolls back.
--
-- "Gone everywhere" is not checked with a list written from memory. The sweep
-- reads every table a member may read (pg_class) and calls every function that
-- hands out data (pg_proc), and looks for the other person in the answer. A new
-- function that is not in the sweep fails the test until someone adds it.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT no_plan();
SELECT set_config('test.' || username, id::text, true) FROM profiles;
SELECT set_config('test.' || slug, id::text, true) FROM groups WHERE slug IN ('esmg', 'sflbl', 'dfwbl', 'mibl');
SELECT set_config('test.classroom', id::text, true) FROM groups WHERE slug = 'sales-basics';
CREATE FUNCTION pg_temp.id(name text) RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT current_setting('test.' || name)::uuid $$;
CREATE FUNCTION pg_temp.become(name text) RETURNS text LANGUAGE sql AS
    $$ SELECT set_config('request.jwt.claim.sub', CASE WHEN name = '' THEN '' ELSE current_setting('test.' || name) END, true) $$;

-- 1. A pair with something in every corner of the app ---------------------------
INSERT INTO posts (id, group_id, author_id, title, content) VALUES
    ('a0000000-0000-4000-8000-000000000001', pg_temp.id('sflbl'), pg_temp.id('arif'), 'Arif in the league', 'A post only for this test, by Arif.'),
    ('a0000000-0000-4000-8000-000000000002', pg_temp.id('sflbl'), pg_temp.id('maya'), 'Maya in the league', 'A post only for this test, by Maya.'),
    ('a0000000-0000-4000-8000-000000000003', pg_temp.id('sflbl'), pg_temp.id('rosa'), 'Rosa in the league', 'A post only for this test, by Rosa.'),
    ('a0000000-0000-4000-8000-000000000004', pg_temp.id('classroom'), pg_temp.id('arif'), 'Arif in class', 'A discussion only for this test.');
INSERT INTO assets (filename, file_url, storage_key, asset_type, uploaded_by, post_id) VALUES
    ('a.jpg', 'private:users/arif-1', 'users/arif-1', 'image', pg_temp.id('arif'), 'a0000000-0000-4000-8000-000000000001');
INSERT INTO comments (id, post_id, author_id, content, parent_comment_id) VALUES
    ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000003', pg_temp.id('arif'), 'Arif under Rosa''s post', NULL),
    ('b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000003', pg_temp.id('maya'), 'Maya under Rosa''s post', NULL),
    ('b0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000002', pg_temp.id('arif'), 'Arif under Maya''s post, @maya', NULL),
    ('b0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000001', pg_temp.id('maya'), 'Maya under Arif''s post', NULL);
INSERT INTO comments (id, recording_id, author_id, content) SELECT 'b0000000-0000-4000-8000-000000000005', id, pg_temp.id('arif'), 'Arif under a lesson' FROM recordings WHERE title = 'Welcome';
INSERT INTO comment_votes (user_id, comment_id, vote_type) VALUES (pg_temp.id('arif'), 'b0000000-0000-4000-8000-000000000002', 'up'), (pg_temp.id('maya'), 'b0000000-0000-4000-8000-000000000001', 'up');
INSERT INTO reactions (user_id, reactable_type, reactable_id, reaction_type) VALUES
    (pg_temp.id('arif'), 'post', 'a0000000-0000-4000-8000-000000000003', 'like'), (pg_temp.id('maya'), 'post', 'a0000000-0000-4000-8000-000000000003', 'like'),
    (pg_temp.id('arif'), 'post', 'a0000000-0000-4000-8000-000000000002', 'fire'), (pg_temp.id('maya'), 'comment', 'b0000000-0000-4000-8000-000000000001', 'like');
INSERT INTO follows (follower_id, following_id) VALUES (pg_temp.id('arif'), pg_temp.id('maya')), (pg_temp.id('maya'), pg_temp.id('arif')), (pg_temp.id('rosa'), pg_temp.id('arif')) ON CONFLICT DO NOTHING;
INSERT INTO messages (id, sender_id, recipient_id, content) VALUES ('c0000000-0000-4000-8000-000000000001', pg_temp.id('arif'), pg_temp.id('maya'), 'Hello Maya'), ('c0000000-0000-4000-8000-000000000002', pg_temp.id('maya'), pg_temp.id('arif'), 'Hello Arif');
INSERT INTO assets (filename, file_url, storage_key, asset_type, uploaded_by, message_id) VALUES ('b.jpg', 'private:users/arif-2', 'users/arif-2', 'image', pg_temp.id('arif'), 'c0000000-0000-4000-8000-000000000001');
INSERT INTO saved_contacts (owner_id, contact_id, note) VALUES (pg_temp.id('maya'), pg_temp.id('arif'), 'Films cafés'), (pg_temp.id('arif'), pg_temp.id('maya'), 'Opens a café') ON CONFLICT DO NOTHING;
INSERT INTO event_attendees (event_id, user_id, status) SELECT id, pg_temp.id('arif'), 'going' FROM events ON CONFLICT DO NOTHING;
INSERT INTO event_attendees (event_id, user_id, status) SELECT id, pg_temp.id('maya'), 'going' FROM events ON CONFLICT DO NOTHING;
UPDATE posts SET is_welcome = false;
UPDATE posts SET is_welcome = true WHERE id = 'a0000000-0000-4000-8000-000000000001';
DELETE FROM checklist_progress WHERE user_id = pg_temp.id('maya') AND step_key = 'welcome_post_comment';
-- Maya once connected with Arif, and has an open request that he answered.
INSERT INTO service_requests (id, buyer_id, group_id, trade_id, market_id, details, status, closed_at, close_reason, connected_at, connected_with)
SELECT 'd0000000-0000-4000-8000-000000000001', pg_temp.id('maya'), pg_temp.id('sflbl'), t.id, m.id, 'A film for my café last year.', 'closed', now(), 'connected', now(), pg_temp.id('arif')
FROM trades t, markets m WHERE t.name = 'Videographer' AND m.name = 'Miami';
INSERT INTO request_interests (request_id, provider_id, note) SELECT id, pg_temp.id('arif'), 'I can help you.' FROM service_requests WHERE buyer_id = pg_temp.id('maya');

-- 2. The sweep ------------------------------------------------------------------
-- Boards may still show a name: the score belongs to everyone (docs/handoff/P8-astra.md).
CREATE TEMP TABLE boards (name text PRIMARY KEY);
INSERT INTO boards VALUES ('leaderboard_weekly'), ('leaderboard_all_time'), ('game_board'), ('get_leaderboard_for_period'), ('weekly_results');
CREATE TEMP TABLE calls (proc text, sql text);
INSERT INTO calls VALUES
    ('admin_member_points', NULL), ('admin_moderation_log', NULL), ('admin_reports', NULL), ('admin_requests', NULL), -- admins only, tested below
    ('admin_metrics', NULL), ('admin_sources', NULL), ('admin_waiting', NULL), -- admins only and counts only, tested in p9_metrics
    ('rules_read_at', 'SELECT rules_read_at()'),
    ('my_ban_reason', 'SELECT my_ban_reason()'),
    ('conversation_list', 'SELECT * FROM conversation_list()'),
    ('feed_page', 'SELECT * FROM feed_page(p_limit => 50)'),
    ('feed_page', 'SELECT * FROM feed_page(p_group => current_setting(''test.sflbl'')::uuid, p_limit => 50)'),
    ('feed_page', 'SELECT * FROM feed_page(p_group => current_setting(''test.classroom'')::uuid)'),
    ('feed_page', 'SELECT * FROM feed_page(p_author => %L)'),
    ('feed_page', 'SELECT * FROM feed_page(p_post => ''a0000000-0000-4000-8000-000000000001'')'),
    ('feed_page', 'SELECT * FROM feed_page(p_post => ''a0000000-0000-4000-8000-000000000002'')'),
    ('full_profile_progress', 'SELECT * FROM full_profile_progress()'),
    ('game_board', NULL), ('get_leaderboard_for_period', NULL), ('weekly_results', NULL),
    ('get_active_announcements', 'SELECT * FROM get_active_announcements(auth.uid())'),
    ('get_activation_stats', NULL), -- hidden Roost feature, numbers only
    ('get_request', 'SELECT get_request(r) FROM pg_temp.request_ids() r'),
    ('get_user_rank', NULL), -- numbers only
    ('join_choices', 'SELECT join_choices()'),
    ('list_saved_contacts', 'SELECT * FROM list_saved_contacts()'),
    ('member_business_profile', 'SELECT member_business_profile(%L)'),
    ('my_blocked_members', NULL), -- the member's own list, tested below
    ('my_game', 'SELECT my_game() WHERE my_game()::text LIKE ''%%a0000000-0000-4000-8000-000000000001%%'''),
    ('my_points', 'SELECT * FROM my_points()'),
    ('my_requests', 'SELECT my_requests()'),
    ('my_unread', 'SELECT * FROM my_unread()'),
    ('preview_request', 'SELECT preview_request(current_setting(''test.sflbl'')::uuid, t.id, m.id) FROM trades t, markets m WHERE t.name = ''Videographer'' AND m.name = ''Miami'''),
    ('requests_for_me', 'SELECT requests_for_me()'),
    ('search_directory', 'SELECT * FROM search_directory(p_limit => 50)'),
    ('search_posts', 'SELECT * FROM search_posts(''test'')'),
    ('search_users', 'SELECT * FROM search_users(''a'')'),
    ('trade_badge_holder', 'SELECT trade_badge_holder(current_setting(''test.sflbl'')::uuid, t.id) FROM trades t WHERE t.name = ''Videographer''');
GRANT SELECT ON calls, boards TO authenticated;
CREATE FUNCTION pg_temp.request_ids() RETURNS SETOF uuid LANGUAGE sql SECURITY DEFINER AS $$ SELECT id FROM public.service_requests $$;
CREATE FUNCTION pg_temp.names(p_person text) RETURNS text LANGUAGE sql SECURITY DEFINER AS
    $$ SELECT id || '|' || display_name || '|"' || username || '"|/' || username || '"' FROM public.profiles WHERE username = p_person $$;

SELECT is((SELECT string_agg(DISTINCT p.proname, ', ') FROM pg_proc p WHERE pronamespace = 'public'::regnamespace AND provolatile = 's'
    AND has_function_privilege('authenticated', p.oid, 'execute') AND prorettype NOT IN ('boolean'::regtype, 'integer'::regtype)
    AND proname NOT IN (SELECT proc FROM calls)), NULL, 'every function that hands out data is in the sweep');

-- Where the signed-in member still finds the other person. Runs as the member.
CREATE FUNCTION pg_temp.found(p_person text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE needles text := pg_temp.names(p_person); person uuid := current_setting('test.' || p_person)::uuid; r record; n bigint; places text[] := '{}';
BEGIN
    FOR r IN SELECT relname FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r', 'v', 'm')
        AND has_table_privilege('authenticated', oid, 'select') AND relname NOT IN (SELECT name FROM boards) LOOP
        EXECUTE format('SELECT count(*) FROM public.%I t WHERE to_jsonb(t)::text ~ %L', r.relname, needles) INTO n;
        IF n > 0 THEN places := places || r.relname::text; END IF;
    END LOOP;
    FOR r IN SELECT DISTINCT proc, sql FROM calls WHERE sql IS NOT NULL LOOP
        EXECUTE format('SELECT count(*) FROM (%s) t WHERE to_jsonb(t)::text ~ %L', format(r.sql, person), needles) INTO n;
        -- my_game() gives only the address of the welcome post, so any row counts.
        IF r.proc = 'my_game' THEN EXECUTE 'SELECT count(*) FROM (' || format(r.sql, person) || ') t' INTO n; END IF;
        IF n > 0 THEN places := places || (r.proc || '()'); END IF;
    END LOOP;
    RETURN (SELECT string_agg(DISTINCT x, ', ' ORDER BY x) FROM unnest(places) x);
END $$;

SET LOCAL ROLE authenticated;
SELECT pg_temp.become('maya');
SELECT is(pg_temp.found('arif'), 'assets, comment_votes, comments, conversation_list(), event_attendees, feed_page(), follows, get_request(), group_members, list_saved_contacts(), '
    || 'member_business_profile(), messages, my_game(), my_requests(), notifications, posts, preview_request(), profiles, reactions, saved_contacts, search_directory(), search_posts(), search_users(), service_requests, trade_badge_holder()',
    'before the block, Maya meets Arif in all these places, so the sweep can find him');
SELECT pg_temp.become('arif');
SELECT is(pg_temp.found('maya'), 'comment_votes, comments, conversation_list(), event_attendees, feed_page(), follows, get_request(), group_members, list_saved_contacts(), '
    || 'member_business_profile(), messages, notifications, posts, profiles, reactions, requests_for_me(), saved_contacts, search_posts(), search_users()', 'and Arif meets Maya here');

-- 3. The block ------------------------------------------------------------------
SELECT pg_temp.become('maya');
SELECT lives_ok($$ SELECT block_member(pg_temp.id('arif')) $$, 'Maya blocks Arif');
SELECT lives_ok($$ SELECT block_member(pg_temp.id('arif')) $$, 'and doing it twice is harmless');
SELECT is(pg_temp.found('arif'), 'member_blocks, service_requests', 'Arif is gone for Maya, except in her own list and as an id in her own old request');
SELECT is((SELECT string_agg(display_name, ',') FROM my_blocked_members()), 'Arif Khan', 'her list names him, so she can unblock him');
SELECT pg_temp.become('arif');
SELECT is(pg_temp.found('maya'), NULL, 'Maya is gone for Arif, everywhere');
SELECT is((SELECT count(*) FROM member_blocks), 0::bigint, 'and nothing tells him that he is blocked');
SELECT is((SELECT count(*) FROM my_blocked_members()), 0::bigint, 'not in his own list either');

-- Nobody else notices anything.
SELECT pg_temp.become('rosa');
SELECT ok((SELECT count(*) FROM posts WHERE id IN ('a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002')) = 2, 'Rosa still sees both');
SELECT is((SELECT comment_count FROM feed_page(p_post => 'a0000000-0000-4000-8000-000000000003')), 2, 'and both comments under her post');
SELECT is((SELECT count(*) FROM member_blocks), 0::bigint, 'and no blocks of other members');
SELECT pg_temp.become('maya');
SELECT is((SELECT comment_count FROM feed_page(p_post => 'a0000000-0000-4000-8000-000000000003')), 1, 'Maya counts one comment there');
SELECT is((SELECT reactions FROM feed_page(p_post => 'a0000000-0000-4000-8000-000000000003')), '{"like": 1}'::jsonb, 'and one like, her own');

-- 4. No new contact, either way ---------------------------------------------------
SELECT throws_like($$ INSERT INTO messages (sender_id, recipient_id, content) VALUES (auth.uid(), pg_temp.id('arif'), 'Hi') $$, '%row-level security%', 'Maya cannot write to him');
SELECT throws_like($$ SELECT send_message(pg_temp.id('arif'), 'Hi') $$, '%row-level security%', 'also not from the phone app');
SELECT throws_ok($$ SELECT save_contact(pg_temp.id('arif')) $$, 'This member is not available', 'she cannot save him');
SELECT throws_like($$ INSERT INTO follows (follower_id, following_id) VALUES (auth.uid(), pg_temp.id('arif')) $$, '%row-level security%', 'or follow him');
SELECT throws_ok($$ SELECT report_item('member', pg_temp.id('arif'), 'spam') $$, 'This is no longer available', 'what is out of sight is reported before blocking');
SELECT pg_temp.become('arif');
SELECT throws_like($$ INSERT INTO messages (sender_id, recipient_id, content) VALUES (auth.uid(), pg_temp.id('maya'), 'Hi') $$, '%row-level security%', 'he cannot write to her');
SELECT throws_like($$ SELECT send_message(pg_temp.id('maya'), 'Hi') $$, '%row-level security%', 'also not from the phone app');
SELECT throws_like($$ INSERT INTO follows (follower_id, following_id) VALUES (auth.uid(), pg_temp.id('maya')) $$, '%row-level security%', 'or follow her');
SELECT throws_like($$ INSERT INTO comments (post_id, author_id, content) VALUES ('a0000000-0000-4000-8000-000000000002', auth.uid(), 'Still here') $$, '%row-level security%', 'or comment on her post by its address');
SELECT throws_like($$ SELECT toggle_reaction(auth.uid(), 'post', 'a0000000-0000-4000-8000-000000000002', 'love') $$, '%', 'or react to it');
SELECT throws_like($$ INSERT INTO reactions (user_id, reactable_type, reactable_id, reaction_type) VALUES (auth.uid(), 'comment', 'b0000000-0000-4000-8000-000000000002', 'love') $$, '%row-level security%', 'or to her comment');
SELECT throws_like($$ SELECT toggle_comment_vote(auth.uid(), 'b0000000-0000-4000-8000-000000000002', 'down') $$, '%', 'or vote on it');
SELECT throws_ok($$ SELECT express_interest(id, 'Me!') FROM pg_temp.request_ids() r(id) LIMIT 1 $$, 'This request is not available', 'or answer her request');
SELECT lives_ok($$ INSERT INTO comments (post_id, author_id, content) VALUES ('a0000000-0000-4000-8000-000000000003', auth.uid(), 'Ask @maya, she knows.') $$, 'he can still write her name under a third member''s post');
SELECT pg_temp.become('maya');
SELECT is((SELECT count(*) FROM notifications WHERE title LIKE 'Arif%'), 0::bigint, 'but it does not alert her, and old alerts from him are gone');
RESET ROLE;
SELECT is((SELECT count(*) FROM notifications WHERE (user_id, actor_id) IN ((pg_temp.id('maya'), pg_temp.id('arif')), (pg_temp.id('arif'), pg_temp.id('maya')))), 0::bigint, 'none is stored either');
SELECT is((SELECT bool_and(opens_at <= now()) FROM service_requests WHERE buyer_id = pg_temp.id('maya') AND status = 'open'), true, 'her request no longer waits for him');
SELECT is((SELECT count(*) FROM follows WHERE (follower_id, following_id) IN ((pg_temp.id('maya'), pg_temp.id('arif')), (pg_temp.id('arif'), pg_temp.id('maya')))), 0::bigint, 'they no longer follow each other');
SELECT ok(NOT can_view_business_photo(pg_temp.id('maya'), 'users/' || pg_temp.id('arif') || '/business/a.jpg'), 'his photos are closed to her');

-- 5. Unblocking -------------------------------------------------------------------
SET LOCAL ROLE authenticated;
SELECT pg_temp.become('arif');
SELECT lives_ok($$ SELECT unblock_member(pg_temp.id('maya')) $$, 'Arif cannot lift a block that is not his');
SELECT is((SELECT count(*) FROM posts WHERE author_id = pg_temp.id('maya')), 0::bigint, 'nothing changed');
SELECT pg_temp.become('maya');
SELECT unblock_member(pg_temp.id('arif'));
SELECT is((SELECT count(*) FROM messages WHERE id::text LIKE 'c0000000%'), 2::bigint, 'after unblocking, the old chat is back');
SELECT ok(member_business_profile(pg_temp.id('arif')) IS NOT NULL, 'and so is the profile');
SELECT is((SELECT note FROM list_saved_contacts() WHERE username = 'arif'), 'Films cafés', 'and the saved contact with its note');
SELECT lives_ok($$ SELECT send_message(pg_temp.id('arif'), 'Hi again') $$, 'and they can write');

-- 6. Who cannot be blocked --------------------------------------------------------
SELECT throws_ok($$ SELECT block_member(pg_temp.id('sara')) $$, 'Admins and moderators cannot be blocked. You can report them instead', 'an admin cannot be blocked');
SELECT throws_ok($$ SELECT block_member(auth.uid()) $$, 'You cannot block yourself', 'nor yourself');
SELECT throws_ok($$ SELECT block_member(gen_random_uuid()) $$, 'This member is not available', 'nor nobody');
SELECT throws_ok($$ SELECT block_member('00000000-0000-4000-8000-00000000dead') $$, 'This member is not available', 'nor the former member');
SELECT throws_like($$ INSERT INTO member_blocks (blocker_id, blocked_id) VALUES (auth.uid(), pg_temp.id('sara')) $$, '%permission denied%', 'the table takes no direct writes');
SELECT pg_temp.become('sara');
SELECT throws_like($$ SELECT block_member(pg_temp.id('maya')) $$, 'Admins and moderators cannot be blocked%', 'an admin cannot look away from a member');
RESET ROLE;
-- A block from before a promotion stops working.
INSERT INTO member_blocks (blocker_id, blocked_id) VALUES (pg_temp.id('maya'), pg_temp.id('noah'));
SET LOCAL ROLE authenticated;
SELECT pg_temp.become('noah');
SELECT is((SELECT count(*) FROM profiles WHERE username = 'maya'), 0::bigint, 'Noah does not see Maya');
RESET ROLE;
SELECT pg_temp.become('');
UPDATE profiles SET role = 'moderator' WHERE username = 'noah';
SET LOCAL ROLE authenticated;
SELECT pg_temp.become('noah');
SELECT is((SELECT count(*) FROM profiles WHERE username = 'maya'), 1::bigint, 'as a moderator he does');
SELECT ok((SELECT count(*) FROM posts WHERE author_id = pg_temp.id('maya')) > 0, 'and her posts');
RESET ROLE;
SELECT pg_temp.become('');
UPDATE profiles SET role = 'user' WHERE username = 'noah';
INSERT INTO group_members (group_id, user_id, role) VALUES (pg_temp.id('sflbl'), pg_temp.id('noah'), 'moderator');
SET LOCAL ROLE authenticated;
SELECT pg_temp.become('noah');
SELECT ok((SELECT count(*) FROM posts WHERE author_id = pg_temp.id('maya')) > 0, 'the manager of a league they share sees her too');
RESET ROLE;
DELETE FROM group_members WHERE user_id = pg_temp.id('noah') AND group_id = pg_temp.id('sflbl');
DELETE FROM member_blocks;
SELECT is((SELECT string_agg(nspname, ',') FROM pg_namespace WHERE nspname = 'private' AND has_schema_privilege('anon', oid, 'usage')), NULL, 'visitors cannot reach the private functions');

-- 7. Hidden posts and comments ----------------------------------------------------
UPDATE posts SET hidden_at = now() WHERE id = 'a0000000-0000-4000-8000-000000000001';
UPDATE comments SET hidden_at = now() WHERE id = 'b0000000-0000-4000-8000-000000000001';
-- Every place that could show the text or the address.
CREATE FUNCTION pg_temp.shows(p_text text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE r record; n bigint; places text[] := '{}';
BEGIN
    FOR r IN SELECT relname AS name, format('SELECT * FROM public.%I', relname) AS sql FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r', 'v', 'm') AND has_table_privilege('authenticated', oid, 'select')
        UNION ALL SELECT proc || '()', format(sql, current_setting('test.arif')) FROM calls WHERE sql IS NOT NULL LOOP
        EXECUTE format('SELECT count(*) FROM (%s) t WHERE to_jsonb(t)::text ~ %L', r.sql, p_text) INTO n;
        IF n > 0 THEN places := places || r.name::text; END IF;
    END LOOP;
    RETURN (SELECT string_agg(DISTINCT x, ', ' ORDER BY x) FROM unnest(places) x);
END $$;
DELETE FROM notifications;
SET LOCAL ROLE authenticated;
SELECT pg_temp.become('maya');
SELECT is(pg_temp.shows('Arif in the league|A post only for this test, by Arif|a0000000-0000-4000-8000-000000000001'), NULL, 'a hidden post is nowhere for a member: not its text, not its address');
SELECT is(pg_temp.shows('Arif under Rosa|b0000000-0000-4000-8000-000000000001'), NULL, 'nor a hidden comment');
SELECT is((SELECT count(*) FROM assets WHERE storage_key = 'users/arif-1'), 0::bigint, 'the photos of the post are closed too');
SELECT throws_like($$ INSERT INTO comments (post_id, author_id, content) VALUES ('a0000000-0000-4000-8000-000000000001', auth.uid(), 'Hello?') $$, '%row-level security%', 'nobody can comment on it');
SELECT throws_ok($$ SELECT report_item('post', 'a0000000-0000-4000-8000-000000000001', 'spam') $$, 'This is no longer available', 'or report it again');
SELECT is((SELECT comment_count FROM feed_page(p_post => 'a0000000-0000-4000-8000-000000000003')), 2, 'comment counts leave hidden ones out');
SELECT pg_temp.become('arif');
SELECT ok((SELECT hidden_at IS NOT NULL FROM posts WHERE id = 'a0000000-0000-4000-8000-000000000001'), 'the writer sees the post, marked');
SELECT ok((SELECT hidden_at IS NOT NULL FROM comments WHERE id = 'b0000000-0000-4000-8000-000000000001'), 'and the comment, marked');
SELECT throws_ok($$ UPDATE posts SET hidden_at = NULL WHERE id = 'a0000000-0000-4000-8000-000000000001' $$, 'Only PowerBase admins hide a post', 'but cannot show it again');
SELECT throws_ok($$ UPDATE comments SET hidden_at = NULL WHERE id = 'b0000000-0000-4000-8000-000000000001' $$, 'Only PowerBase admins hide a comment', 'nor the comment');
SELECT throws_ok($$ UPDATE posts SET content = 'Better now' WHERE id = 'a0000000-0000-4000-8000-000000000001' $$, 'This post is hidden, so it cannot be edited', 'or rewrite it');
SELECT throws_ok($$ UPDATE comments SET content = 'Better now' WHERE id = 'b0000000-0000-4000-8000-000000000001' $$, 'This comment is hidden, so it cannot be edited', 'nor the comment');
SELECT pg_temp.become('sara');
SELECT is((SELECT count(*) FROM posts WHERE id = 'a0000000-0000-4000-8000-000000000001'), 1::bigint, 'an admin still reads it');
RESET ROLE;
SELECT pg_temp.become('');
UPDATE profiles SET role = 'moderator' WHERE username = 'noah';
SET LOCAL ROLE authenticated;
SELECT pg_temp.become('noah');
SELECT is((SELECT count(*) FROM posts WHERE id = 'a0000000-0000-4000-8000-000000000001'), 0::bigint, 'a moderator does not: hiding is for admins in version 1');
RESET ROLE;
SELECT pg_temp.become('');
UPDATE profiles SET role = 'user' WHERE username = 'noah';

-- 8. Admin-only columns -----------------------------------------------------------
SET LOCAL ROLE authenticated;
SELECT pg_temp.become('maya');
INSERT INTO posts (id, group_id, author_id, content, is_pinned, is_welcome, is_edited, hidden_at, created_at)
VALUES ('a0000000-0000-4000-8000-000000000009', pg_temp.id('sflbl'), auth.uid(), 'I pin myself', true, true, true, now(), now() - interval '1 year');
SELECT is((SELECT (is_pinned, is_welcome, is_edited, hidden_at IS NULL, created_at = now())::text FROM posts WHERE id = 'a0000000-0000-4000-8000-000000000009'), '(f,f,f,t,t)', 'a member sets none of these on a new post');
SELECT throws_ok($$ UPDATE posts SET is_pinned = true WHERE id = 'a0000000-0000-4000-8000-000000000009' $$, 'Only admins pin a post', 'nor pins it later');
SELECT throws_ok($$ UPDATE posts SET is_welcome = true WHERE id = 'a0000000-0000-4000-8000-000000000009' $$, 'Only PowerBase admins choose the welcome post', 'nor makes it the welcome post');
SELECT throws_ok($$ UPDATE posts SET hidden_at = now() WHERE id = 'a0000000-0000-4000-8000-000000000009' $$, 'Only PowerBase admins hide a post', 'nor hides it');
UPDATE posts SET content = 'I do not pin myself', is_edited = false WHERE id = 'a0000000-0000-4000-8000-000000000009';
SELECT ok((SELECT is_edited FROM posts WHERE id = 'a0000000-0000-4000-8000-000000000009'), 'an edit is always marked as one');
SELECT throws_like($$ UPDATE notifications SET title = 'x' $$, '%permission denied%', 'an alert can only be marked as read');
SELECT throws_like($$ INSERT INTO notifications (user_id, type, title) VALUES (pg_temp.id('rosa'), 'announcement', 'Free money') $$, '%permission denied%', 'nobody writes alerts for others');
SELECT throws_ok($$ UPDATE profiles SET role = 'admin' WHERE id = auth.uid() $$, 'Only superadmins can change user roles', 'roles stay protected');
SELECT throws_ok($$ UPDATE profiles SET approved_at = now() - interval '1 year' WHERE id = auth.uid() $$, 'Membership is managed by PowerBase', 'and the start of membership');
SELECT throws_ok($$ UPDATE profiles SET is_banned = false, ban_reason = 'x' WHERE id = auth.uid() $$, 'Only admins can modify ban status', 'and a ban');
RESET ROLE;
INSERT INTO group_members (group_id, user_id, role) VALUES (pg_temp.id('sflbl'), pg_temp.id('noah'), 'moderator');
SET LOCAL ROLE authenticated;
SELECT pg_temp.become('noah');
SELECT lives_ok($$ UPDATE posts SET is_pinned = true WHERE id = 'a0000000-0000-4000-8000-000000000009' $$, 'a league manager can pin in their league');
SELECT throws_ok($$ UPDATE posts SET content = 'Buy from Noah' WHERE id = 'a0000000-0000-4000-8000-000000000009' $$, 'Only the writer can edit a post', 'but not rewrite someone else''s words');
RESET ROLE;

-- 9. Access is otherwise the same ---------------------------------------------------
-- The old rule, as it was written, beside the new one, for every member and post.
CREATE FUNCTION pg_temp.old_rule(p_group uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT can_access_group(auth.uid(), p_group) OR is_platform_admin(auth.uid()) $$;
UPDATE posts SET hidden_at = NULL; UPDATE comments SET hidden_at = NULL;
INSERT INTO groups (id, slug, name, is_private, is_premium, kind) VALUES ('e0000000-0000-4000-8000-000000000001', 'closed-room', 'Closed room', true, false, 'classroom'), ('e0000000-0000-4000-8000-000000000002', 'paid-room', 'Paid room', false, true, 'classroom');
INSERT INTO posts (group_id, author_id, content) SELECT id, pg_temp.id('sara'), 'In ' || slug FROM groups WHERE slug IN ('closed-room', 'paid-room');
INSERT INTO group_members (group_id, user_id) VALUES ('e0000000-0000-4000-8000-000000000001', pg_temp.id('ella'));
SELECT pg_temp.become('');
UPDATE profiles SET is_banned = true WHERE username = 'ben';
CREATE FUNCTION pg_temp.visible() RETURNS TABLE (posts bigint, comments bigint) LANGUAGE sql AS $$ SELECT (SELECT count(*) FROM public.posts), (SELECT count(*) FROM public.comments) $$;
CREATE FUNCTION pg_temp.expected() RETURNS TABLE (posts bigint, comments bigint) LANGUAGE sql SECURITY DEFINER AS $$
    SELECT (SELECT count(*) FROM public.posts p WHERE pg_temp.old_rule(p.group_id)),
        (SELECT count(*) FROM public.comments c WHERE pg_temp.old_rule(coalesce((SELECT group_id FROM public.posts WHERE id = c.post_id), (SELECT group_id FROM public.recordings WHERE id = c.recording_id)))) $$;
CREATE FUNCTION pg_temp.same_for_all(p_payments text) RETURNS SETOF text LANGUAGE plpgsql AS $$
DECLARE who record; seen record; should record;
BEGIN
    UPDATE public.site_settings SET value = p_payments WHERE key = 'feature_payments';
    FOR who IN SELECT id, username FROM public.profiles LOOP
        PERFORM set_config('request.jwt.claim.sub', who.id::text, true);
        SET LOCAL ROLE authenticated;
        SELECT * INTO seen FROM pg_temp.visible();
        RESET ROLE;
        SELECT * INTO should FROM pg_temp.expected();
        IF seen::text <> should::text THEN RETURN NEXT who.username || ' ' || seen::text || ' instead of ' || should::text; END IF;
    END LOOP;
END $$;
SELECT is_empty($$ SELECT * FROM pg_temp.same_for_all('disabled') $$, 'every account reads exactly the posts and comments it read before');
SELECT is_empty($$ SELECT * FROM pg_temp.same_for_all('enabled') $$, 'also if payments are ever turned on');
SET LOCAL ROLE authenticated;
SELECT pg_temp.become('maya');
SELECT is((SELECT count(*) FROM posts WHERE group_id = 'e0000000-0000-4000-8000-000000000001'), 0::bigint, 'a private classroom stays private');
SELECT pg_temp.become('ella');
SELECT is((SELECT count(*) FROM posts WHERE group_id = 'e0000000-0000-4000-8000-000000000001'), 1::bigint, 'and open to its members');
SELECT pg_temp.become('jules');
SELECT is((SELECT count(*) FROM posts) + (SELECT count(*) FROM comments) + (SELECT count(*) FROM reactions) + (SELECT count(*) FROM follows), 0::bigint, 'someone waiting for approval reads nothing');
RESET ROLE;
SET LOCAL ROLE anon;
SELECT is((SELECT count(*) FROM posts) + (SELECT count(*) FROM comments) + (SELECT count(*) FROM reactions) + (SELECT count(*) FROM follows) + (SELECT count(*) FROM comment_votes) + (SELECT count(*) FROM assets), 0::bigint, 'and a visitor reads nothing');
RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
