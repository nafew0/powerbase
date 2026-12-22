-- P8: deleting an account. Run after a local reset.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT no_plan();
SELECT set_config('test.' || username, id::text, true) FROM profiles;
SELECT set_config('test.' || slug, id::text, true) FROM groups WHERE slug IN ('esmg', 'sflbl', 'dfwbl', 'mibl');
SELECT set_config('test.classroom', id::text, true) FROM groups WHERE slug = 'sales-basics';
CREATE FUNCTION pg_temp.id(name text) RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT current_setting('test.' || name)::uuid $$;
CREATE FUNCTION pg_temp.become(name text) RETURNS text LANGUAGE sql AS
    $$ SELECT set_config('request.jwt.claim.sub', CASE WHEN name = '' THEN '' ELSE current_setting('test.' || name) END, true) $$;
CREATE FUNCTION pg_temp.alerts(who text, kind text) RETURNS bigint LANGUAGE sql SECURITY DEFINER AS
    $$ SELECT count(*) FROM public.notifications WHERE user_id = current_setting('test.' || who)::uuid AND type::text = kind $$;
-- Arif is the busiest member of the demo: a badge, requests, chats, points, photos.
-- 1. More of him, in every kind of place ------------------------------------------------
INSERT INTO posts (id, group_id, author_id, title, content) VALUES ('a0000000-0000-4000-8000-000000000001', pg_temp.id('sflbl'), pg_temp.id('arif'), 'With a photo', 'A photo of my work');
INSERT INTO assets (filename, file_url, storage_key, asset_type, uploaded_by, post_id) VALUES ('a.jpg', 'private:users/x', 'users/' || pg_temp.id('arif') || '/groups/g/posts/a.jpg', 'image', pg_temp.id('arif'), 'a0000000-0000-4000-8000-000000000001');
INSERT INTO comments (id, post_id, author_id, content) VALUES ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', pg_temp.id('maya'), 'Lovely picture');
INSERT INTO messages (id, sender_id, recipient_id, content) VALUES ('c0000000-0000-4000-8000-000000000001', pg_temp.id('maya'), pg_temp.id('arif'), 'Look at this');
INSERT INTO assets (filename, file_url, storage_key, asset_type, uploaded_by, message_id) VALUES ('m.jpg', 'private:users/y', 'users/' || pg_temp.id('maya') || '/messages/m.jpg', 'image', pg_temp.id('maya'), 'c0000000-0000-4000-8000-000000000001');
INSERT INTO saved_contacts (owner_id, contact_id, note) VALUES (pg_temp.id('maya'), pg_temp.id('arif'), 'Arif, films cafés') ON CONFLICT DO NOTHING;
INSERT INTO device_tokens (token, user_id, platform) VALUES ('ExponentPushToken[arif]', pg_temp.id('arif'), 'ios');
INSERT INTO invites (name, email, league_ids) VALUES ('Arif Khan', 'arif@example.test', ARRAY[pg_temp.id('sflbl')]);
INSERT INTO reactions (user_id, reactable_type, reactable_id, reaction_type) SELECT pg_temp.id('arif'), 'post', id, 'like' FROM posts WHERE author_id = pg_temp.id('maya') LIMIT 1 ON CONFLICT DO NOTHING;
SET LOCAL ROLE authenticated;
SELECT pg_temp.become('maya');
SELECT report_item('post', 'a0000000-0000-4000-8000-000000000001', 'other', 'Please look at this');
SELECT report_item('member', pg_temp.id('arif'), 'scam', 'Arif asked for cash');
SELECT pg_temp.become('arif');
SELECT report_item('member', pg_temp.id('maya'), 'other', 'She reported me');
SELECT pg_temp.become('sara');
SELECT moderate_item('member', pg_temp.id('arif'), 'warn', 'Please invoice your work');
SELECT throws_like($$ SELECT delete_member_account(pg_temp.id('maya')) $$, '%permission denied%', 'not even an admin deletes an account through the API');
RESET ROLE;
SELECT pg_temp.become('');
CREATE TEMP TABLE before AS SELECT (SELECT count(*) FROM posts) AS posts, (SELECT count(*) FROM comments) AS comments, (SELECT count(*) FROM posts WHERE author_id = pg_temp.id('arif')) AS his_posts,
    (SELECT count(*) FROM comments WHERE author_id = pg_temp.id('arif')) AS his_comments, member_points(pg_temp.id('maya')) AS maya_points;
SELECT ok((SELECT his_posts > 3 AND his_comments > 3 FROM before), 'he wrote posts and comments');
CREATE FUNCTION pg_temp.delete_as_server(who uuid) RETURNS void LANGUAGE plpgsql AS $$ BEGIN SET LOCAL ROLE service_role; PERFORM public.delete_member_account(who); RESET ROLE; END $$;

-- 2. He leaves ------------------------------------------------------------------------------
SELECT lives_ok($$ SELECT pg_temp.delete_as_server(pg_temp.id('arif')) $$, 'the server deletes his account');
SELECT is((SELECT (SELECT count(*) FROM posts) || ' ' || (SELECT count(*) FROM comments)), (SELECT posts || ' ' || comments FROM before), 'no post and no comment is lost');
SELECT is((SELECT count(*) FROM posts WHERE author_id = private.former_member()) || ' ' || (SELECT count(*) FROM comments WHERE author_id = private.former_member()), (SELECT his_posts || ' ' || his_comments FROM before), 'his are under the former member');
-- Every id column and every text column of every table.
CREATE FUNCTION pg_temp.traces(p_id uuid, p_texts text) RETURNS SETOF text LANGUAGE plpgsql AS $$
DECLARE t record; n bigint;
BEGIN
    FOR t IN SELECT c.oid::regclass AS name FROM pg_class c JOIN pg_namespace s ON s.oid = c.relnamespace WHERE s.nspname IN ('public', 'auth') AND c.relkind = 'r' AND c.relname NOT IN ('audit_log_entries') LOOP
        EXECUTE format('SELECT count(*) FROM %s t WHERE to_jsonb(t)::text ~* %L', t.name, p_id || '|' || p_texts) INTO n;
        IF n > 0 THEN RETURN NEXT t.name::text; END IF;
    END LOOP;
END $$;
SELECT results_eq($$ SELECT DISTINCT x FROM pg_temp.traces(pg_temp.id('arif'), 'arif@example|Arif Khan|"arif"|555-0134') x ORDER BY 1 $$, $$ VALUES ('comments'), ('file_deletions') $$, 'no id, name, email or phone is left in any table, also not in other members'' notes and alerts');
SELECT is((SELECT string_agg(content, ',') FROM comments WHERE author_id <> private.former_member() AND content ~ 'Arif Khan'), NULL, 'except where he wrote his own name in a comment that stays');
SELECT is((SELECT prefix || ' ' || array_to_string(also, ',') FROM file_deletions), 'users/' || pg_temp.id('arif') || '/ users/' || pg_temp.id('maya') || '/messages/m.jpg', 'the server is told to delete his folder, and Maya''s photo from the chat that is gone');
SELECT is((SELECT count(*) FROM assets WHERE post_id = 'a0000000-0000-4000-8000-000000000001'), 0::bigint, 'his photos leave his posts');
SELECT is((SELECT count(*) FROM messages WHERE id = 'c0000000-0000-4000-8000-000000000001'), 0::bigint, 'the chat is gone for both sides');
SELECT is(member_points(pg_temp.id('maya')), (SELECT maya_points FROM before), 'nobody else loses points');
SELECT is((SELECT count(*) FROM trade_badges b JOIN trades t ON t.id = b.trade_id WHERE t.name = 'Videographer' AND b.removed_at IS NULL), 0::bigint, 'his badge is free');
SELECT is((SELECT bool_and(opens_at <= now()) FROM service_requests WHERE buyer_id = pg_temp.id('maya') AND status = 'open'), true, 'and requests that waited for him are open');
-- What moderation keeps.
SELECT is((SELECT status || '|' || (snapshot ->> 'content') FROM content_reports WHERE target_id = 'a0000000-0000-4000-8000-000000000001'), 'open|A photo of my work', 'an open report about his post can still be decided');
SELECT is((SELECT count(*) FROM content_reports WHERE kind = 'member' AND member_id IS NULL AND (status = 'open' OR snapshot <> '{}' OR note IS NOT NULL)), 0::bigint, 'reports about him are closed and emptied');
SELECT is((SELECT status || '|' || note FROM content_reports WHERE member_id = pg_temp.id('maya')), 'open|She reported me', 'his own open report about someone else stays, without his name');
SELECT is((SELECT count(*) FROM moderation_log WHERE member_id IS NULL AND action = 'warned' AND reason = 'Please invoice your work'), 1::bigint, 'the log keeps the warning, without saying whom');
SELECT is((SELECT count(*) FROM removed_accounts), 0::bigint, 'he was not removed, so no fingerprint is kept');

-- 3. How it looks ---------------------------------------------------------------------------------
SET LOCAL ROLE authenticated;
SELECT pg_temp.become('maya');
SELECT is((SELECT author ->> 'name' || '|' || (author ->> 'username') FROM feed_page(p_post => 'a0000000-0000-4000-8000-000000000001')), 'Former member|former_member', 'his post says Former member');
SELECT is((SELECT count(*) FROM search_users('former')) + (SELECT count(*) FROM search_directory(p_query => 'former')), 0::bigint, 'who is not found in the search or the directory');
SELECT throws_like($$ INSERT INTO messages (sender_id, recipient_id, content) VALUES (auth.uid(), '00000000-0000-4000-8000-00000000dead', 'Hello?') $$, '%row-level security%', 'and gets no chat');
SELECT lives_ok($$ SELECT report_item('comment', (SELECT id FROM comments WHERE author_id = '00000000-0000-4000-8000-00000000dead' LIMIT 1), 'spam') $$, 'a comment that stayed can still be reported');
SELECT pg_temp.become('sara');
SELECT lives_ok($$ SELECT moderate_item('post', 'a0000000-0000-4000-8000-000000000001', 'hide', 'Shows a customer') $$, 'and hidden');
SELECT throws_ok($$ SELECT moderate_item('post', 'a0000000-0000-4000-8000-000000000001', 'warn', 'Too late') $$, 'This member has already left', 'but nobody can be warned');
SELECT is((SELECT count(*) FROM game_board('all') WHERE display_name IN ('Arif Khan', 'Former member')), 0::bigint, 'his row leaves the board');
RESET ROLE;
SELECT pg_temp.become('');
SELECT throws_ok($$ UPDATE posts SET author_id = pg_temp.id('maya') WHERE id = 'a0000000-0000-4000-8000-000000000001' $$, 'Post league and author cannot change', 'a post still never moves to another member');

-- 4. Someone who was removed can leave too -----------------------------------------------------------
SET LOCAL ROLE authenticated;
SELECT pg_temp.become('sara');
SELECT moderate_item('member', pg_temp.id('omar'), 'remove', 'Asked members for cash');
RESET ROLE;
SELECT pg_temp.become('');
SELECT lives_ok($$ SELECT pg_temp.delete_as_server(pg_temp.id('omar')) $$, 'a removed member deletes their account');
SELECT is((SELECT reason || '|' || length(email_hash) FROM removed_accounts), 'Asked members for cash|64', 'the reason stays with a fingerprint of the address');
SELECT is_empty($$ SELECT * FROM pg_temp.traces(pg_temp.id('omar'), 'omar@example|Omar Haddad|555-0148') x WHERE x <> 'file_deletions' $$, 'and nothing else');
DELETE FROM notifications;
INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
VALUES ('f0000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'omar@example.test', '', now(), '{"username":"omar2","display_name":"Omar H"}', now(), now(), '', '', '', '');
INSERT INTO applications (user_id, email, name, league_ids, intent, contribution, heard_from) VALUES ('f0000000-0000-4000-8000-000000000001', 'Omar@example.test', 'Omar H', ARRAY[pg_temp.id('mibl')], 'find', 'I will be nice this time around, really.', 'A friend');
SELECT is((SELECT title || '|' || link FROM notifications WHERE user_id = pg_temp.id('sara')), 'A removed member applied again|/admin/applications', 'admins notice when that address applies again');
SELECT lives_ok($$ SELECT pg_temp.delete_as_server('f0000000-0000-4000-8000-000000000001') $$, 'someone who waits for approval can leave as well');

-- 5. An admin who built things ------------------------------------------------------------------------
UPDATE groups SET cover_url = 'http://localhost:3002/api/upload/public/' || translate(encode(convert_to('users/' || pg_temp.id('sara') || '/images/cover.jpg', 'UTF8'), 'base64'), '+/=' || chr(10), '-_') WHERE slug = 'sales-basics';
UPDATE recordings SET video_url = 'private:users/' || pg_temp.id('sara') || '/groups/' || pg_temp.id('classroom') || '/videos/v.mp4' WHERE title = 'Welcome';
CREATE TEMP TABLE built AS SELECT (SELECT count(*) FROM groups) AS groups, (SELECT count(*) FROM events) AS events, (SELECT count(*) FROM recordings) AS lessons, (SELECT count(*) FROM announcements) AS announcements;
SELECT lives_ok($$ SELECT pg_temp.delete_as_server(pg_temp.id('sara')) $$, 'an admin leaves');
SELECT is((SELECT ((SELECT count(*) FROM groups), (SELECT count(*) FROM events), (SELECT count(*) FROM recordings), (SELECT count(*) FROM announcements))::text), (SELECT (groups, events, lessons, announcements)::text FROM built), 'classrooms, lessons, events and announcements stay');
SELECT is((SELECT cardinality(keep) FROM file_deletions WHERE prefix = 'users/' || pg_temp.id('sara') || '/'), 2, 'with the lesson video and the cover picture');
SELECT ok((SELECT keep @> ARRAY['users/' || pg_temp.id('sara') || '/images/cover.jpg'] FROM file_deletions WHERE prefix = 'users/' || pg_temp.id('sara') || '/'), 'found inside its public address');
SELECT throws_ok($$ SELECT pg_temp.delete_as_server((SELECT id FROM profiles WHERE role = 'superadmin')) $$, 'You are the only owner. Make another member superadmin first', 'the last owner cannot leave PowerBase without one');
SELECT throws_ok($$ SELECT pg_temp.delete_as_server(private.former_member()) $$, 'This account does not exist', 'and the former member stays');
SELECT * FROM finish();
ROLLBACK;
