-- Chat functions, devices and the push queue. Rolls back.
BEGIN;
DO $$
DECLARE a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid(); m uuid; n integer; r record;
    ta text := 'ExponentPushToken[test-a]'; tb text := 'ExponentPushToken[test-b]';
BEGIN
    INSERT INTO auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    SELECT id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', id || '@example.test', now(), '{}', '{}', now(), now() FROM unnest(ARRAY[a, b, c]) AS t(id);
    UPDATE profiles SET member_status = 'approved' WHERE id IN (a, b);
    UPDATE profiles SET display_name = 'Bea', is_online = true, last_seen_at = now() WHERE id = b;
    DELETE FROM push_jobs;

    -- 1. A person waiting for approval can register a phone
    PERFORM set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated', 'aal', 'aal1')::text, true);
    SET LOCAL ROLE authenticated;
    PERFORM register_device('ExponentPushToken[test-c]', 'ios', '1.0.0');
    ASSERT (SELECT count(*) = 1 FROM device_tokens), 'waiting person has a phone';
    BEGIN PERFORM register_device('https://example.test', 'ios'); ASSERT false, 'not a token'; EXCEPTION WHEN check_violation THEN NULL; END;
    BEGIN INSERT INTO device_tokens (token, user_id, platform) VALUES (tb, a, 'ios'); ASSERT false, 'for someone else'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;

    -- 2. Chat: words, photos, both or neither
    PERFORM set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated', 'aal', 'aal1')::text, true);
    PERFORM register_device(tb, 'android');
    PERFORM set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated', 'aal', 'aal1')::text, true);
    PERFORM register_device(ta, 'ios');
    m := send_message(b, '  Hello  ');
    ASSERT (SELECT content = 'Hello' FROM messages WHERE id = m), 'trimmed';
    m := send_message(b, '', jsonb_build_array(jsonb_build_object('key', 'users/' || a || '/messages/1.jpg'), jsonb_build_object('key', 'users/' || a || '/messages/2.jpg')));
    ASSERT (SELECT content = 'Attachment' FROM messages WHERE id = m) AND (SELECT count(*) = 2 FROM assets WHERE message_id = m), 'photos only';
    BEGIN PERFORM send_message(b, '  '); ASSERT false, 'empty'; EXCEPTION WHEN raise_exception THEN NULL; END;
    BEGIN PERFORM send_message(b, 'x', jsonb_build_array(jsonb_build_object('key', 'users/' || b || '/messages/9.jpg'))); ASSERT false, 'not my file'; EXCEPTION WHEN raise_exception THEN NULL; END;
    ASSERT (SELECT count(*) = 2 FROM messages), 'all or nothing';
    BEGIN PERFORM send_message(c, 'x'); ASSERT false, 'not a member yet'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;

    -- 3. The list and the counts
    -- One transaction gives both messages the same time; real ones differ.
    RESET ROLE; PERFORM set_config('request.jwt.claims', '', true);
    UPDATE messages SET created_at = created_at - interval '1 minute' WHERE sender_id = a AND content = 'Hello';
    PERFORM set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated', 'aal', 'aal1')::text, true); SET LOCAL ROLE authenticated;
    SELECT * INTO r FROM conversation_list();
    ASSERT r.last_mine AND r.last_photo AND r.unread = 0 AND r.other->>'name' = 'Bea' AND (r.other->>'online')::boolean, 'my side';
    PERFORM set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated', 'aal', 'aal1')::text, true);
    SELECT * INTO r FROM conversation_list();
    ASSERT NOT r.last_mine AND r.unread = 2, 'their side';
    SELECT * INTO r FROM my_unread();
    ASSERT r.messages = 2 AND r.alerts = 0, 'a chat counts once';
    ASSERT (SELECT count(*) = 1 FROM device_tokens), 'only my own phone';

    -- 4. The queue: no text for a chat, the right phone, one server at a time
    RESET ROLE;
    SELECT count(*) INTO n FROM claim_push_jobs() j WHERE j.tokens = ARRAY[tb] AND j.body IS NULL AND j.link = '/messages/' || a AND j.badge = 2;
    ASSERT n = 2, 'both pushed';
    ASSERT (SELECT count(*) = 0 FROM claim_push_jobs()), 'not twice';
    UPDATE push_jobs SET next_try_at = now();
    ASSERT (SELECT count(*) = 2 FROM claim_push_jobs()), 'again after a failure';
    UPDATE push_jobs SET next_try_at = now(); UPDATE messages SET is_read = true WHERE recipient_id = b;
    ASSERT (SELECT count(*) = 0 FROM claim_push_jobs()), 'already read';
    ASSERT NOT EXISTS (SELECT 1 FROM push_jobs WHERE done_at IS NULL), 'dropped';

    -- 5. Turned off, not listed, no phone
    DELETE FROM push_jobs;
    SET LOCAL ROLE authenticated;
    INSERT INTO push_muted (topic) VALUES ('messages');
    BEGIN INSERT INTO push_muted (user_id, topic) VALUES (a, 'messages'); ASSERT false, 'for someone else'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    RESET ROLE;
    INSERT INTO messages (sender_id, recipient_id, content) VALUES (a, b, 'muted');
    INSERT INTO notifications (user_id, type, title) VALUES (b, 'new_follower', 'not pushed'), (b, 'application_decision', 'always'), (b, 'comment_reply', 'still on');
    ASSERT (SELECT array_agg(n2.title ORDER BY j.id) FROM push_jobs j JOIN notifications n2 ON n2.id = j.notification_id) = ARRAY['always', 'still on'], 'rules';
    DELETE FROM device_tokens WHERE user_id = b; DELETE FROM push_jobs;
    INSERT INTO notifications (user_id, type, title) VALUES (b, 'application_decision', 'no phone');
    ASSERT NOT EXISTS (SELECT 1 FROM push_jobs), 'nothing to push to';

    -- 6. A phone follows the last person who signed in on it; signing out removes it
    PERFORM set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated', 'aal', 'aal1')::text, true);
    SET LOCAL ROLE authenticated;
    PERFORM register_device(ta, 'ios');
    RESET ROLE; ASSERT (SELECT user_id = b FROM device_tokens WHERE token = ta), 'moved'; SET LOCAL ROLE authenticated;
    DELETE FROM device_tokens WHERE token = ta;
    RESET ROLE; ASSERT NOT EXISTS (SELECT 1 FROM device_tokens WHERE token = ta), 'removed'; SET LOCAL ROLE authenticated;

    -- 7. Members cannot run the queue or read it
    BEGIN PERFORM claim_push_jobs(); ASSERT false, 'server only'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    BEGIN PERFORM 1 FROM push_jobs; ASSERT false, 'private'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;

    -- 8. Reaction alerts point to a page that exists
    RESET ROLE;
    INSERT INTO posts (group_id, author_id, content) SELECT id, b, 'p' FROM groups WHERE slug = 'sflbl' RETURNING id INTO m;
    INSERT INTO reactions (user_id, reactable_type, reactable_id, reaction_type) VALUES (a, 'post', m, 'like');
    ASSERT (SELECT link = '/post/' || m FROM notifications WHERE user_id = b AND type = 'new_reaction'), 'reaction link';
    ASSERT NOT EXISTS (SELECT 1 FROM notifications WHERE link LIKE '/posts/%'), 'old links fixed';
    RAISE NOTICE 'chat_push: 8 checks passed';
END $$;
ROLLBACK;
