-- P10: one test per hole the review closed (docs/handoff/P10-security-astra.md). Each of
-- these was possible before 20261229100000_astra_p10_security.sql.
-- Run after a local reset (scripts/dev/db-test.sh). Everything rolls back.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT no_plan();
CREATE FUNCTION pg_temp.id(p_name text) RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER AS $$ SELECT id FROM public.profiles WHERE username = p_name $$;
CREATE FUNCTION pg_temp.become(p_name text) RETURNS text LANGUAGE sql AS $$ SELECT set_config('request.jwt.claim.sub', CASE WHEN p_name = '' THEN '' ELSE pg_temp.id(p_name)::text END, true) $$;
CREATE FUNCTION pg_temp.league(p_slug text) RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER AS $$ SELECT id FROM public.groups WHERE slug = p_slug $$;

-- 1. An account belongs to whoever proves the address
CREATE FUNCTION pg_temp.sign_up(p_name text, p_data jsonb DEFAULT '{}') RETURNS uuid LANGUAGE sql AS $$
    INSERT INTO auth.users (id, email, encrypted_password, raw_user_meta_data, aud, role) VALUES (gen_random_uuid(), p_name || '@example.test', 'a stranger''s password', p_data || jsonb_build_object('username', p_name), 'authenticated', 'authenticated') RETURNING id $$;
SELECT pg_temp.sign_up('p10_victim');
UPDATE auth.users SET confirmation_sent_at = now() WHERE email = 'p10_victim@example.test';
SELECT is((SELECT encrypted_password FROM auth.users WHERE email = 'p10_victim@example.test'), 'a stranger''s password', 'an account waits with the password it was made with');
UPDATE auth.users SET email_confirmed_at = now() WHERE email = 'p10_victim@example.test';
SELECT is((SELECT encrypted_password FROM auth.users WHERE email = 'p10_victim@example.test'), '', 'and loses it when the owner of the address confirms');
UPDATE auth.users SET encrypted_password = 'my own' WHERE email = 'p10_victim@example.test';
UPDATE auth.users SET email_confirmed_at = now() + interval '1 second' WHERE email = 'p10_victim@example.test';
SELECT is((SELECT encrypted_password FROM auth.users WHERE email = 'p10_victim@example.test'), 'my own', 'a password set later stays');
SELECT pg_temp.sign_up('p10_made');
UPDATE auth.users SET email_confirmed_at = now() WHERE email = 'p10_made@example.test';
SELECT is((SELECT encrypted_password FROM auth.users WHERE email = 'p10_made@example.test'), 'a stranger''s password', 'an account the server makes keeps its password');
INSERT INTO site_settings (key, value) VALUES ('feature_password_signup', 'enabled');
SELECT pg_temp.sign_up('p10_roost');
UPDATE auth.users SET confirmation_sent_at = now() WHERE email = 'p10_roost@example.test';
UPDATE auth.users SET email_confirmed_at = now() WHERE email = 'p10_roost@example.test';
SELECT is((SELECT encrypted_password FROM auth.users WHERE email = 'p10_roost@example.test'), 'a stranger''s password', 'Roost''s password sign-up still works when it is switched on');
SELECT ok(NOT has_function_privilege('authenticated', 'end_sessions(uuid)', 'execute') AND NOT has_function_privilege('anon', 'end_sessions(uuid)', 'execute'), 'only the server ends sessions');
INSERT INTO auth.sessions (id, user_id, created_at, updated_at) VALUES (gen_random_uuid(), pg_temp.id('p10_victim'), now(), now()), (gen_random_uuid(), pg_temp.id('maya'), now(), now());
SELECT end_sessions(pg_temp.id('p10_victim'));
SELECT is((SELECT count(*) FROM auth.sessions WHERE user_id = pg_temp.id('p10_victim')) || ' ' || (SELECT count(*) > 0 FROM auth.sessions WHERE user_id = pg_temp.id('maya')), '0 true', 'of one account');

-- 2. Names and pictures
SELECT pg_temp.sign_up('p10_loud', jsonb_build_object('display_name', repeat('<b>', 500), 'avatar_url', 'javascript:alert(1)', 'role', 'superadmin', 'member_status', 'approved'));
SELECT is((SELECT (length(display_name), avatar_url, role, member_status)::text FROM profiles WHERE username = 'p10_loud'), '(80,,user,pending)', 'sign-up data becomes a short name and nothing else');
SELECT pg_temp.sign_up('p10_blank', '{"display_name": "   "}');
SELECT is((SELECT display_name FROM profiles WHERE username = 'p10_blank'), 'New User', 'a blank name becomes a real one');
SELECT pg_temp.become('maya');
SET LOCAL ROLE authenticated;
SELECT throws_ok($$ UPDATE profiles SET display_name = repeat('a', 81) WHERE id = auth.uid() $$, '23514', NULL, 'a name has 80 characters');
SELECT throws_ok($$ UPDATE profiles SET display_name = ' ' WHERE id = auth.uid() $$, '23514', NULL, 'and at least one');
SELECT throws_ok(format($$ UPDATE profiles SET %s = %L WHERE id = auth.uid() $$, col, url), '23514', NULL, col || ' cannot be ' || url)
    FROM unnest(ARRAY['avatar_url', 'cover_url']) col, unnest(ARRAY['https://evil.test/who-looks.gif', 'javascript:alert(1)', 'data:image/svg+xml,<svg/>', '//evil.test/api/upload/public/x', 'https://x/api/upload/public/a?b']) url;
SELECT lives_ok($$ UPDATE profiles SET avatar_url = 'http://localhost:3002/api/upload/public/dXNlcnM', cover_url = NULL WHERE id = auth.uid() $$, 'an uploaded picture is fine');
SELECT throws_ok(format($$ INSERT INTO assets (filename, file_url, storage_key, asset_type, uploaded_by) VALUES ('contract.pdf', %L, 'users/' || auth.uid() || '/uploads/a.pdf', 'document', auth.uid()) $$, url), 'P0001', 'A file is shown from its own storage', 'a file cannot lead to ' || url)
    FROM unnest(ARRAY['https://evil.test/contract.pdf', 'javascript:alert(1)', 'private:users/' || pg_temp.id('arif') || '/uploads/a.pdf', 'https://evil.test/api/upload/public/dXNlcnM']) url;
SELECT lives_ok($$ INSERT INTO assets (filename, file_url, storage_key, asset_type, uploaded_by) VALUES ('a.jpg', 'private:users/' || auth.uid() || '/messages/a.jpg', 'users/' || auth.uid() || '/messages/a.jpg', 'image', auth.uid()) $$, 'its own private address works');
SELECT lives_ok($$ INSERT INTO assets (filename, file_url, storage_key, asset_type, uploaded_by) SELECT 'b.jpg', 'http://localhost:3002/api/upload/public/' || rtrim(translate(replace(encode(convert_to(k, 'UTF8'), 'base64'), E'\n', ''), '+/', '-_'), '='), k, 'image', auth.uid()
    FROM (SELECT 'users/' || auth.uid() || '/images/1798-a-long-name-of-a-picture-that-needs-more-than-one-line.jpg' AS k) x $$, 'and so does its own public one');
RESET ROLE;

-- 3. Removals
SELECT pg_temp.become('sara');
SET LOCAL ROLE authenticated;
SELECT throws_ok($$ UPDATE profiles SET is_banned = true WHERE username = 'powerbase_admin' $$, 'P0001', 'Cannot ban a superadmin', 'an admin cannot remove the owner by changing the row');
SELECT lives_ok($$ UPDATE profiles SET is_banned = true, ban_reason = 'Spam', banned_by = auth.uid(), banned_at = '2026-12-01' WHERE username = 'leo' $$, 'an admin removes a member the old way');
SELECT ok(ban_user(pg_temp.id('noah'), auth.uid(), 'Rude'), 'and the new way');
SELECT pg_temp.become('maya');
SELECT is((SELECT string_agg(concat_ws(' ', username, is_banned, ban_reason, banned_by, banned_at), ', ' ORDER BY username) FROM profiles WHERE username IN ('leo', 'noah')), 'leo t, noah t', 'members do not learn who did it, when or why');
RESET ROLE;
SELECT is((SELECT string_agg(concat_ws(' ', p.username, b.reason, a.username, b.banned_at::date), ', ' ORDER BY p.username) FROM private.ban_reasons b JOIN profiles p ON p.id = b.user_id JOIN profiles a ON a.id = b.banned_by WHERE p.username IN ('leo', 'noah')),
    'leo Spam sara 2026-12-01, noah Rude sara ' || current_date, 'it is kept for the team');
SELECT is((SELECT string_agg(a.username, ',') FROM moderation_log l JOIN profiles a ON a.id = l.admin_id WHERE l.member_id IN (pg_temp.id('leo'), pg_temp.id('noah')) AND l.action = 'removed' AND l.created_at >= now()), 'sara,sara', 'and the log names the admin');
SELECT pg_temp.become('');
UPDATE profiles SET is_banned = true, banned_by = pg_temp.id('sara') WHERE username = 'arif';
SELECT is((SELECT a.username FROM moderation_log l JOIN profiles a ON a.id = l.admin_id WHERE l.member_id = pg_temp.id('arif') AND l.action = 'removed'), 'sara', 'also when the server writes it');
SELECT delete_member_account(pg_temp.id('leo'));
SELECT is((SELECT reason || ' ' || removed_at::date FROM removed_accounts), 'Spam 2026-12-01', 'and the note about a deleted account keeps the reason and the date');
UPDATE profiles SET is_banned = false WHERE username IN ('noah', 'arif');
SELECT is((SELECT count(*) FROM private.ban_reasons WHERE user_id IN (pg_temp.id('noah'), pg_temp.id('arif'))), 0::bigint, 'letting someone back in clears it');

-- 4. Requests
SELECT is(has_column_privilege('authenticated', 'service_requests', 'connected_with', 'select') OR has_column_privilege('authenticated', 'service_requests', 'badge_holder_id', 'select'), false, 'the row of a request names no other member');

-- 5. Comments, chat and leagues
INSERT INTO groups (id, slug, name, is_private, kind) VALUES ('e1000000-0000-4000-8000-000000000001', 'p10-closed', 'Closed class', true, 'classroom');
INSERT INTO recordings (id, group_id, title, content, published_by) VALUES ('e2000000-0000-4000-8000-000000000001', 'e1000000-0000-4000-8000-000000000001', 'Closed lesson', 'x', pg_temp.id('sara'));
INSERT INTO group_members (group_id, user_id) VALUES ('e1000000-0000-4000-8000-000000000001', pg_temp.id('ella'));
INSERT INTO posts (id, group_id, author_id, content) VALUES ('a1000000-0000-4000-8000-000000000001', pg_temp.league('sflbl'), pg_temp.id('arif'), 'An open post'), ('a1000000-0000-4000-8000-000000000002', pg_temp.league('sflbl'), pg_temp.id('arif'), 'Another');
INSERT INTO comments (id, post_id, author_id, content) VALUES ('b1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', pg_temp.id('arif'), 'First');
SELECT pg_temp.become('maya');
SET LOCAL ROLE authenticated;
SELECT throws_like($$ INSERT INTO comments (recording_id, author_id, content) VALUES ('e2000000-0000-4000-8000-000000000001', auth.uid(), 'I am not in this class') $$, '%row-level security%', 'nobody outside a private classroom comments in it');
SELECT throws_like($$ INSERT INTO comments (post_id, recording_id, author_id, content) VALUES ('a1000000-0000-4000-8000-000000000001', 'e2000000-0000-4000-8000-000000000001', auth.uid(), 'Two places') $$, '%row-level security%', 'also not through an open post');
SELECT lives_ok($$ INSERT INTO comments (recording_id, author_id, content) SELECT id, auth.uid(), 'In an open class' FROM recordings WHERE title = 'Welcome' $$, 'a readable lesson takes comments');
SELECT throws_ok($$ INSERT INTO comments (post_id, author_id, content, parent_comment_id) VALUES ('a1000000-0000-4000-8000-000000000002', auth.uid(), 'Hi', 'b1000000-0000-4000-8000-000000000001') $$, 'P0001', 'This comment is no longer available', 'an answer stands under the comment it answers');
SELECT lives_ok($$ INSERT INTO comments (post_id, author_id, content, parent_comment_id) VALUES ('a1000000-0000-4000-8000-000000000001', auth.uid(), 'Hi', 'b1000000-0000-4000-8000-000000000001') $$, 'which works as before');
INSERT INTO messages (id, sender_id, recipient_id, content, created_at, is_read, read_at) VALUES ('c1000000-0000-4000-8000-000000000001', auth.uid(), pg_temp.id('arif'), 'You never saw this', '2020-01-01', true, now());
SELECT is((SELECT (created_at = now(), is_read, read_at)::text FROM messages WHERE id = 'c1000000-0000-4000-8000-000000000001'), '(t,f,)', 'a message is new and unread, whatever the sender says');
SELECT pg_temp.become('arif');
UPDATE messages SET is_read = true, id = gen_random_uuid(), content = 'Changed' WHERE id = 'c1000000-0000-4000-8000-000000000001';
SELECT is((SELECT (is_read, content)::text FROM messages WHERE id = 'c1000000-0000-4000-8000-000000000001'), '(t,"You never saw this")', 'the receiver only marks it as read');
RESET ROLE;
SELECT pg_temp.become('');
UPDATE groups SET created_by = pg_temp.id('maya') WHERE slug = 'mibl';
SELECT pg_temp.become('maya');
SET LOCAL ROLE authenticated;
WITH x AS (UPDATE groups SET name = 'Mine now' WHERE slug = 'mibl' RETURNING 1) SELECT is((SELECT count(*) FROM x), 0::bigint, 'someone who once made a league has no power over it');
WITH x AS (DELETE FROM groups WHERE slug = 'mibl' RETURNING 1) SELECT is((SELECT count(*) FROM x), 0::bigint, 'and cannot delete it');

-- 6. Text
CREATE FUNCTION pg_temp.posts(p_text text, p_title text DEFAULT NULL) RETURNS text LANGUAGE plpgsql AS $$
BEGIN INSERT INTO posts (group_id, author_id, content, title) VALUES (pg_temp.league('sflbl'), auth.uid(), p_text, p_title); RETURN 'posted'; EXCEPTION WHEN raise_exception THEN RETURN SQLERRM; END $$;
SELECT is(pg_temp.posts(format('<p>See <a href=%s>this</a></p>', address)), 'Links are for badge holders and admins. Take the link out to send this.', 'a link, however it is written: ' || address)
    FROM unnest(ARRAY['"https://evil.test"', '"https:\\evil.test"', '"/\evil.test"', '"/&#47;evil.test"', '"https:&#47;&#47;evil.test"', '"https://localhost:x@evil.test/a"', E'"ht\ntps://evil.test"', '"https:evil.test"', '"data:text/html,x"', '''//evil.test''', 'https:evil.test', E'"/\t/evil.test"', '" https:/evil.test"', '"javascript:alert(1)"']) address;
SELECT is(pg_temp.posts(format('<p>See <a href="%s">this</a></p>', address)), 'posted', 'not a link to somewhere else: ' || address)
    FROM unnest(ARRAY['/post/1', '/', '/directory?q=a&b=c', '#part-1', 'http://localhost:5175/post/1', 'mailto:maya@example.test', 'tel:+13055550100']) address;
SELECT is(pg_temp.posts('https://localhost:x@evil.test'), 'Links are for badge holders and admins. Take the link out to send this.', 'the same in plain text');
SELECT is(pg_temp.posts(repeat('a', 10001)), 'This is too long. Shorten it a little.', 'a post has 10,000 characters');
SELECT is(pg_temp.posts('Hello', repeat('a', 201)), 'This is too long. Shorten it a little.', 'and a title 200');
SELECT throws_ok($$ INSERT INTO messages (sender_id, recipient_id, content) VALUES (auth.uid(), pg_temp.id('arif'), repeat('a', 5001)) $$, 'P0001', 'This is too long. Shorten it a little.', 'a message 5,000');
-- Hostile text took seconds each. Generous limits and the best of three, because the machine may be busy.
CREATE FUNCTION pg_temp.seconds(p_command text) RETURNS numeric LANGUAGE plpgsql AS $$
DECLARE began timestamptz; x text; best numeric;
BEGIN
    FOR i IN 1..3 LOOP
        began := clock_timestamp(); EXECUTE p_command INTO x; best := least(best, extract(epoch FROM clock_timestamp() - began));
        EXIT WHEN best < 0.5;
    END LOOP;
    RETURN best;
END $$;
SELECT ok(pg_temp.seconds(format('SELECT pg_temp.posts(repeat(%L, %s))', piece, 9900 / length(piece))) < 2, 'quickly checked: ' || piece) FROM unnest(ARRAY['<', '<a', '<!--', '<!', '<script', 'a.', 'some words ', '&#1']) piece;
SELECT ok(pg_temp.seconds($$ SELECT pg_temp.posts(repeat('<a', 1000000)) $$) < 2, 'two megabytes are refused before they are read');
SELECT ok(pg_temp.seconds($$ SELECT count(*)::text FROM search_posts(repeat('ab cd ', 200000)) $$) < 2, 'a long search is cut: posts');
SELECT ok(pg_temp.seconds($$ SELECT count(*)::text FROM search_users(repeat('%a_', 300000)) $$) < 2, 'and members');
SELECT ok((SELECT count(*) FROM search_users('ari')) = 1 AND (SELECT count(*) FROM search_posts('open post')) > 0, 'a normal search finds as before');
RESET ROLE;
SELECT is(visible_text(html), said, 'cleaning gives the same text: ' || html) FROM (VALUES ('<p>One</p> two', 'One two'), ('a <b', 'a'), ('<!-- x > --> y', 'y'), ('<script>x<b></script>z', 'z'), ('1 < 2 > 1', '1 < 2 > 1'), ('a&nbsp;b&#8203;c', 'a bc'), ('<!-- open <b>c</b>', ''), ('<style>a</STYLE>b</style>c', 'c')) v(html, said);

-- 7. How much one member can write
SELECT pg_temp.become('maya');
SET LOCAL ROLE authenticated;
DELETE FROM reactions WHERE user_id = auth.uid();
SELECT throws_ok($$ INSERT INTO messages (sender_id, recipient_id, content) SELECT auth.uid(), pg_temp.id('arif'), 'Spam ' || n FROM generate_series(1, 401) n $$, 'P0001', 'That is a lot in one hour. Take a short break and try again', 'not 401 messages at once');
SELECT throws_ok($$ INSERT INTO posts (group_id, author_id, content) SELECT pg_temp.league('sflbl'), auth.uid(), 'Spam ' || n FROM generate_series(1, 61) n $$, 'P0001', 'That is a lot in one hour. Take a short break and try again', 'nor 61 posts');
SELECT throws_ok($$ INSERT INTO comments (post_id, author_id, content) SELECT 'a1000000-0000-4000-8000-000000000001', auth.uid(), 'Spam ' || n FROM generate_series(1, 201) n $$, 'P0001', 'That is a lot in one hour. Take a short break and try again', 'nor 201 comments');
SELECT lives_ok($$ INSERT INTO messages (sender_id, recipient_id, content) SELECT auth.uid(), pg_temp.id('arif'), 'Busy chat ' || n FROM generate_series(1, 200) n $$, 'two hundred are fine');
SELECT toggle_reaction(auth.uid(), 'post', 'a1000000-0000-4000-8000-000000000001', 'like') FROM generate_series(1, 9);
DELETE FROM follows WHERE follower_id = auth.uid();
INSERT INTO follows (follower_id, following_id) VALUES (auth.uid(), pg_temp.id('arif')); DELETE FROM follows WHERE follower_id = auth.uid(); INSERT INTO follows (follower_id, following_id) VALUES (auth.uid(), pg_temp.id('arif'));
SELECT register_device('ExpoPushToken[p10-' || n || ']', 'ios') FROM generate_series(1, 30) n;
RESET ROLE;
SELECT is((SELECT count(*) FROM notifications WHERE user_id = pg_temp.id('arif') AND actor_id = pg_temp.id('maya') AND type = 'new_reaction' AND source_id = 'a1000000-0000-4000-8000-000000000001'), 1::bigint, 'the same reaction, again and again, is one alert');
SELECT is((SELECT count(*) FROM notifications WHERE user_id = pg_temp.id('arif') AND actor_id = pg_temp.id('maya') AND type = 'new_follower' AND created_at >= now()), 1::bigint, 'and so is following again');
SELECT is((SELECT count(*) || ' ' || bool_or(token = 'ExpoPushToken[p10-30]') FROM device_tokens WHERE user_id = pg_temp.id('maya')), '10 true', 'a member has ten phones at most, the newest included');
SELECT pg_temp.become('sara');
SET LOCAL ROLE authenticated;
SELECT lives_ok($$ INSERT INTO messages (sender_id, recipient_id, content) SELECT auth.uid(), pg_temp.id('arif'), 'Hello ' || n FROM generate_series(1, 401) n $$, 'admins have no limit');

-- 8. Hidden features
SELECT throws_ok($$ SELECT request_activation(auth.uid(), gen_random_uuid(), 'https://x.test', 'me', 'my password') $$, 'P0001', 'Activations are off', 'nobody stores a password for a feature that is off, not even an admin');
RESET ROLE;

-- 9. Roles in a league (20261229110000)
SELECT pg_temp.become('');
INSERT INTO group_members (group_id, user_id, role) VALUES (pg_temp.league('sflbl'), pg_temp.id('noah'), 'admin'), (pg_temp.league('sflbl'), pg_temp.id('ben'), 'moderator'), (pg_temp.league('sflbl'), pg_temp.id('imani'), 'member')
    ON CONFLICT (group_id, user_id) DO UPDATE SET role = excluded.role;
DELETE FROM group_members WHERE group_id = pg_temp.league('sflbl') AND user_id IN (pg_temp.id('ella'), pg_temp.id('omar'));
CREATE FUNCTION pg_temp.role_of(p_name text) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER AS $$ SELECT role::text FROM public.group_members WHERE group_id = pg_temp.league('sflbl') AND user_id = pg_temp.id(p_name) $$;
SELECT pg_temp.become('ben'); SET LOCAL ROLE authenticated;
SELECT throws_ok($$ UPDATE group_members SET role = 'admin' WHERE group_id = pg_temp.league('sflbl') AND user_id = auth.uid() $$, '42501', 'Only an admin of this group gives roles', 'a moderator cannot make themselves admin');
SELECT throws_ok($$ UPDATE group_members SET role = 'member' WHERE group_id = pg_temp.league('sflbl') AND user_id = pg_temp.id('noah') $$, '42501', NULL, 'nor take the role from the admin');
DELETE FROM group_members WHERE group_id = pg_temp.league('sflbl') AND user_id = pg_temp.id('noah');
SELECT is(pg_temp.role_of('noah'), 'admin', 'nor remove the admin');
SELECT throws_ok($$ INSERT INTO group_members (group_id, user_id, role) VALUES (pg_temp.league('sflbl'), pg_temp.id('ella'), 'admin') $$, '42501', NULL, 'nor add a friend as admin');
SELECT lives_ok($$ INSERT INTO group_members (group_id, user_id, role) VALUES (pg_temp.league('sflbl'), pg_temp.id('ella'), 'member') $$, 'adding a member still works');
DELETE FROM group_members WHERE group_id = pg_temp.league('sflbl') AND user_id = pg_temp.id('imani');
SELECT is(pg_temp.role_of('imani'), NULL, 'and removing one');
SELECT pg_temp.become('noah');
SELECT lives_ok($$ UPDATE group_members SET role = 'moderator' WHERE group_id = pg_temp.league('sflbl') AND user_id = pg_temp.id('ella') $$, 'the admin of the group gives roles');
SELECT throws_ok($$ UPDATE group_members SET user_id = pg_temp.id('omar') WHERE group_id = pg_temp.league('sflbl') AND user_id = pg_temp.id('ella') $$, 'P0001', NULL, 'and cannot hand a membership to someone else');
SELECT pg_temp.become('ben');
DELETE FROM group_members WHERE group_id = pg_temp.league('sflbl') AND user_id = auth.uid();
SELECT is(pg_temp.role_of('ben'), NULL, 'a moderator can leave');

-- 10. Boards count whole weeks (20261229110000)
RESET ROLE; SELECT pg_temp.become('');
CREATE TEMP TABLE bounds AS SELECT et_midnight(et_week(now())) AS monday, et_week(now()) AS week;
INSERT INTO point_activities (user_id, action_type, points, description, created_at) SELECT pg_temp.id('arif'), 'manual_adjustment', 7, 'Test', monday + interval '1 minute' FROM bounds;
GRANT SELECT ON bounds TO authenticated;
CREATE FUNCTION pg_temp.board(p_from timestamptz) RETURNS bigint LANGUAGE sql STABLE AS $$ SELECT total_points FROM get_leaderboard_for_period(NULL, p_from) WHERE user_id = pg_temp.id('arif') $$;
SELECT pg_temp.become('maya'); SET LOCAL ROLE authenticated;
SELECT is((SELECT pg_temp.board(monday + interval '2 minutes') FROM bounds), (SELECT pg_temp.board(monday) FROM bounds), 'moving the start inside a week shows a member nothing new');
SELECT is((SELECT r.points FROM bounds, get_user_rank(pg_temp.id('arif'), NULL, week, week) r), (SELECT r.points FROM bounds, get_user_rank(pg_temp.id('arif'), NULL, week, week + 6) r), 'nor does asking for one day of someone else');
SELECT pg_temp.become('sara');
SELECT isnt((SELECT pg_temp.board(monday + interval '2 minutes') FROM bounds), (SELECT pg_temp.board(monday) FROM bounds), 'an admin still asks for exact times');
RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
