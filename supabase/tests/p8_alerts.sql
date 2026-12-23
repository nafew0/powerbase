-- P8: alerts, preferences, reminders and emails. Run after a local reset.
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
SELECT is((SELECT string_agg(e::text, ', ') FROM unnest(enum_range(NULL::notification_type)) e WHERE NOT EXISTS (SELECT FROM alert_rules WHERE type = e::text)
    AND e::text NOT IN ('group_invite', 'group_join', 'new_follower', 'points_report', 'application_decision')), NULL, 'every type has a rule, or is one that only shows in the app');
SELECT is((SELECT count(*) FROM alert_rules r, (SELECT to_jsonb(p) AS p FROM (SELECT (get_notification_preferences(gen_random_uuid())).*) p) x
    WHERE (alert_pref IS NOT NULL AND NOT p ? alert_pref) OR (email_pref <> 'always' AND NOT p ? email_pref)), 0::bigint, 'and every rule names a real preference');
SELECT is((SELECT string_agg(DISTINCT n.type::text, ',' ORDER BY n.type::text) FROM notifications n WHERE user_id = pg_temp.id('maya')),
    'announcement,application_decision,comment_reply,event_reminder,mention,new_comment,new_event,new_follower,new_message,new_reaction,points_report,request_follow_up,request_interest,request_recommendation,streak_reminder,week_one', 'Maya''s demo alerts show every kind a member gets');
SELECT is((SELECT count(*) FROM notifications WHERE email_pending), 0::bigint, 'no demo alert waits to be emailed');
DELETE FROM notifications; DELETE FROM sent_reminders; DELETE FROM device_tokens; DELETE FROM announcements;
CREATE FUNCTION pg_temp.last(who text) RETURNS text LANGUAGE sql SECURITY DEFINER AS
    $$ SELECT type || '|' || title || '|' || coalesce(link, '-') || '|' || email_pending FROM public.notifications WHERE user_id = current_setting('test.' || who)::uuid ORDER BY ctid DESC LIMIT 1 $$;

-- 1. Between members -----------------------------------------------------------------
INSERT INTO posts (id, group_id, author_id, content) VALUES ('a0000000-0000-4000-8000-000000000001', pg_temp.id('sflbl'), pg_temp.id('maya'), 'What should I ask a film maker?');
SET LOCAL ROLE authenticated;
SELECT pg_temp.become('arif');
INSERT INTO comments (id, post_id, author_id, content) VALUES ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', auth.uid(), 'Ask @maya herself, and @rosa too');
SELECT is(pg_temp.last('maya'), 'new_comment|Arif Khan commented on your post|/post/a0000000-0000-4000-8000-000000000001|true', 'a comment');
SELECT is(pg_temp.last('rosa'), 'mention|Arif Khan mentioned you|/post/a0000000-0000-4000-8000-000000000001|true', 'a mention');
SELECT is(pg_temp.alerts('maya', 'mention'), 0::bigint, 'one comment alerts a person once');
SELECT pg_temp.become('rosa');
INSERT INTO comments (post_id, author_id, content, parent_comment_id) VALUES ('a0000000-0000-4000-8000-000000000001', auth.uid(), 'Good question', 'b0000000-0000-4000-8000-000000000001');
SELECT is(pg_temp.last('arif'), 'comment_reply|Rosa Diaz replied to your comment|/post/a0000000-0000-4000-8000-000000000001|true', 'a reply');
SELECT toggle_reaction(auth.uid(), 'comment', 'b0000000-0000-4000-8000-000000000001', 'like');
SELECT is(pg_temp.last('arif'), 'new_reaction|Rosa Diaz reacted to your comment|/post/a0000000-0000-4000-8000-000000000001|false', 'a reaction, never by email');
SELECT pg_temp.become('maya');
INSERT INTO comments (id, recording_id, author_id, content) SELECT 'b0000000-0000-4000-8000-000000000002', id, auth.uid(), 'Is this on YouTube?' FROM recordings WHERE title = 'Welcome';
SELECT pg_temp.become('sara');
INSERT INTO comments (recording_id, author_id, content, parent_comment_id) SELECT id, auth.uid(), 'Yes it is', 'b0000000-0000-4000-8000-000000000002' FROM recordings WHERE title = 'Welcome';
RESET ROLE;
SELECT ok(pg_temp.last('maya') LIKE 'comment_reply|Sara Ali replied to your comment|/classrooms/sales-basics?lesson=%', 'a reply under a lesson links to the lesson');
UPDATE groups SET is_private = true WHERE slug = 'sales-basics';
INSERT INTO comments (recording_id, author_id, content) SELECT id, pg_temp.id('maya'), 'Secret plan, @noah and @sara' FROM recordings WHERE title = 'Welcome';
SELECT is(pg_temp.alerts('noah', 'mention') || ' ' || pg_temp.alerts('sara', 'mention'), '0 1', 'a mention in a private classroom reaches only people who can open it');
SELECT is((SELECT count(*) FROM notifications n JOIN profiles p ON p.id = n.user_id WHERE n.link IS NULL AND n.type <> 'new_follower'), 0::bigint, 'no alert is without a link');

-- 2. What a member turned off -----------------------------------------------------------
SET LOCAL ROLE authenticated;
SELECT pg_temp.become('maya');
INSERT INTO notification_preferences (user_id, notify_comments, email_messages) VALUES (auth.uid(), false, false);
SELECT is((SELECT (email_requests, email_streak, notify_streak, notify_announcements)::text FROM notification_preferences), '(t,f,t,t)', 'the rest keeps its default: email for requests, none for the streak');
SELECT throws_like($$ INSERT INTO notification_preferences (user_id) VALUES (pg_temp.id('arif')) $$, '%', 'nobody sets preferences for others');
RESET ROLE;
DELETE FROM notifications;
INSERT INTO comments (post_id, author_id, content) VALUES ('a0000000-0000-4000-8000-000000000001', pg_temp.id('arif'), 'One more thing');
SELECT is(pg_temp.alerts('maya', 'new_comment'), 0::bigint, 'an alert that is off is not written');
INSERT INTO messages (sender_id, recipient_id, content) VALUES (pg_temp.id('arif'), pg_temp.id('maya'), 'Are you there?');
SELECT ok(pg_temp.last('maya') LIKE 'new_message|New message from Arif Khan|/messages/%|false', 'a chat alert without an email');
SELECT pg_temp.become('');
UPDATE profiles SET is_banned = true WHERE username = 'rosa';
INSERT INTO comments (post_id, author_id, content) VALUES ('a0000000-0000-4000-8000-000000000001', pg_temp.id('arif'), 'Tell @rosa');
SELECT is(pg_temp.alerts('rosa', 'mention'), 0::bigint, 'someone who was removed gets no alerts');
UPDATE profiles SET is_banned = false WHERE username = 'rosa';

-- 3. Announcements and pinned posts --------------------------------------------------------
DELETE FROM notifications;
SET LOCAL ROLE authenticated;
SELECT pg_temp.become('sara');
INSERT INTO announcements (id, title, content, scope, created_by) VALUES ('f0000000-0000-4000-8000-000000000001', 'Two new leagues', 'Coming in spring.', 'global', auth.uid());
INSERT INTO announcements (id, title, content, scope, group_id, created_by) VALUES ('f0000000-0000-4000-8000-000000000002', 'Class moved', 'To Friday.', 'group', pg_temp.id('classroom'), auth.uid());
INSERT INTO announcements (id, title, content, scope, created_by, starts_at) VALUES ('f0000000-0000-4000-8000-000000000003', 'Later', 'Tomorrow.', 'global', auth.uid(), now() + interval '1 day');
SELECT is(pg_temp.last('noah'), 'announcement|Two new leagues|/|true', 'everyone hears an announcement');
SELECT is(pg_temp.alerts('jules', 'announcement') || ' ' || pg_temp.alerts('sara', 'announcement'), '0 0', 'not people who wait for approval, and not its writer');
-- By name: both arrive in the same moment, and which row is stored last is up to the table.
RESET ROLE;
SELECT is((SELECT link || '|' || email_pending FROM notifications WHERE user_id = pg_temp.id('maya') AND title = 'Class moved'), '/classrooms/sales-basics|true', 'a classroom''s announcement goes to its members');
SET LOCAL ROLE authenticated;
UPDATE announcements SET is_active = false WHERE id = 'f0000000-0000-4000-8000-000000000001';
UPDATE announcements SET is_active = true WHERE id = 'f0000000-0000-4000-8000-000000000001';
SELECT is(pg_temp.alerts('noah', 'announcement'), 1::bigint, 'switching it off and on does not repeat it');
SELECT pg_temp.become('maya');
SELECT is((SELECT string_agg(title, ',') FROM get_active_announcements(auth.uid())), 'Two new leagues', 'the banner shows it: before P8 this list was always empty');
SELECT is((SELECT string_agg(title, ',' ORDER BY title) FROM get_active_announcements(auth.uid(), pg_temp.id('classroom'))), 'Class moved,Two new leagues', 'with the classroom''s own on its page');
INSERT INTO announcement_dismissals (announcement_id, user_id) VALUES ('f0000000-0000-4000-8000-000000000001', auth.uid());
SELECT is((SELECT count(*) FROM get_active_announcements(auth.uid())), 0::bigint, 'until she closes it');
SELECT is((SELECT count(*) FROM get_active_announcements(pg_temp.id('noah'))), 0::bigint, 'and not for someone else');
RESET ROLE;
SELECT is(send_announcements(now() + interval '25 hours') > 5, true, 'a planned one goes out when its time comes');
SELECT is(send_announcements(now() + interval '26 hours'), 0, 'once');
DELETE FROM notifications;
SET LOCAL ROLE authenticated;
SELECT pg_temp.become('sara');
INSERT INTO posts (id, group_id, author_id, title, content) VALUES ('a0000000-0000-4000-8000-000000000002', pg_temp.id('mibl'), auth.uid(), 'Winners of the week', 'Imani leads.');
UPDATE posts SET is_pinned = true WHERE id = 'a0000000-0000-4000-8000-000000000002';
UPDATE posts SET is_pinned = false WHERE id = 'a0000000-0000-4000-8000-000000000002';
UPDATE posts SET is_pinned = true WHERE id = 'a0000000-0000-4000-8000-000000000002';
SELECT is(pg_temp.last('imani'), 'announcement|Winners of the week|/post/a0000000-0000-4000-8000-000000000002|true', 'an admin''s pinned post is an announcement to its league');
SELECT is(pg_temp.alerts('imani', 'announcement') || ' ' || pg_temp.alerts('maya', 'announcement'), '1 0', 'once, and only there');
UPDATE posts SET is_pinned = true WHERE id = 'a0000000-0000-4000-8000-000000000001';
SELECT is(pg_temp.alerts('arif', 'announcement'), 0::bigint, 'pinning a member''s post is not news');
SELECT set_welcome_post('a0000000-0000-4000-8000-000000000002', true);
SELECT is(pg_temp.alerts('imani', 'announcement'), 1::bigint, 'and neither is a welcome post');

-- 4. Events ------------------------------------------------------------------------------------
INSERT INTO events (id, title, start_time, end_time, is_virtual, group_id, created_by) VALUES
    ('d0000000-0000-4000-8000-000000000001', 'Tax questions', '2030-07-04 22:00+00', '2030-07-04 23:00+00', true, pg_temp.id('sflbl'), auth.uid()),
    ('d0000000-0000-4000-8000-000000000002', 'Already over', now() - interval '2 hours', now() - interval '1 hour', true, pg_temp.id('sflbl'), auth.uid());
RESET ROLE;
SELECT is(pg_temp.last('maya'), 'new_event|New event: Tax questions|/calendar?event=d0000000-0000-4000-8000-000000000001|false', 'a new event in my league');
SELECT is((SELECT message FROM notifications WHERE type = 'new_event' AND user_id = pg_temp.id('maya')), 'Thu, Jul 4 at 6:00 PM ET. SFLBL', 'with its time in New York');
SELECT is(pg_temp.alerts('noah', 'new_event'), 0::bigint, 'not in a league I did not join');
INSERT INTO event_attendees (event_id, user_id, status) VALUES ('d0000000-0000-4000-8000-000000000001', pg_temp.id('maya'), 'going'), ('d0000000-0000-4000-8000-000000000001', pg_temp.id('arif'), 'maybe'), ('d0000000-0000-4000-8000-000000000001', pg_temp.id('rosa'), 'not_going');
SELECT is(remind_events('2030-07-04 20:59+00'), 0, 'no reminder more than an hour before');
SELECT is(remind_events('2030-07-04 21:05+00'), 2, 'then one for Going and one for Maybe');
SELECT is(remind_events('2030-07-04 21:10+00'), 0, 'once');
SELECT is(pg_temp.last('maya'), 'event_reminder|Starting soon: Tax questions|/calendar?event=d0000000-0000-4000-8000-000000000001|true', 'with a link and an email');
SELECT is(pg_temp.alerts('rosa', 'event_reminder'), 0::bigint, 'not for Can''t go');
UPDATE events SET start_time = '2030-07-05 22:00+00', end_time = '2030-07-05 23:00+00' WHERE id = 'd0000000-0000-4000-8000-000000000001';
SELECT is(remind_events('2030-07-05 21:30+00'), 2, 'a moved event reminds again');
DELETE FROM events WHERE id = 'd0000000-0000-4000-8000-000000000001';
SELECT is((SELECT count(*) FROM notifications WHERE link LIKE '%d0000000-0000-4000-8000-000000000001'), 0::bigint, 'a deleted event takes its alerts along');

-- 5. The streak reminder, 8 pm in New York --------------------------------------------------------
DELETE FROM member_streaks; DELETE FROM notifications;
INSERT INTO member_streaks (user_id, current_streak, longest_streak, last_post_day) VALUES
    (pg_temp.id('maya'), 9, 9, '2030-07-03'), (pg_temp.id('arif'), 4, 9, '2030-07-04'), (pg_temp.id('noah'), 3, 9, '2030-07-01'), (pg_temp.id('imani'), 5, 9, '2030-07-02'), (pg_temp.id('ben'), 0, 9, '2030-07-03'), (pg_temp.id('ella'), 2, 2, '2030-07-03');
INSERT INTO streak_restores (user_id, day) VALUES (pg_temp.id('imani'), '2030-07-03');
INSERT INTO notification_preferences (user_id, notify_streak) VALUES (pg_temp.id('ella'), false);
SELECT is(remind_streaks('2030-07-04 23:59+00'), 0, 'nothing at 7:59 pm');
SELECT is(remind_streaks('2030-07-05 00:00+00'), 2, 'at 8 pm: Maya, and Imani whose missed day was excused');
SELECT is((SELECT title || '|' || link || '|' || email_pending FROM notifications WHERE user_id = pg_temp.id('maya')), 'Your 9-day streak ends tonight|/?compose=1|false', 'with the number of days, and no email by default');
SELECT is(pg_temp.alerts('arif', 'streak_reminder') + pg_temp.alerts('noah', 'streak_reminder') + pg_temp.alerts('ben', 'streak_reminder') + pg_temp.alerts('ella', 'streak_reminder'), 0::bigint, 'not when they posted today, lost it already, have none, or turned it off');
SELECT is(remind_streaks('2030-07-05 00:30+00'), 0, 'once a day');
DELETE FROM sent_reminders;
SELECT is(remind_streaks('2030-01-05 00:30+00') + remind_streaks('2030-01-05 02:00+00'), 0, 'in winter 8 pm is an hour later in UTC');
SELECT is((SELECT schedule || ' ' || active FROM cron.job WHERE jobname = 'powerbase-alerts'), '*/5 * * * * true', 'the job runs every five minutes');

-- 6. Emails, taken by the server ---------------------------------------------------------------------
SELECT pg_temp.become('');
DELETE FROM notifications; DELETE FROM notification_preferences; DELETE FROM messages;
INSERT INTO messages (id, sender_id, recipient_id, content, created_at) VALUES ('c0000000-0000-4000-8000-000000000001', pg_temp.id('arif'), pg_temp.id('maya'), 'First secret', now()), ('c0000000-0000-4000-8000-000000000002', pg_temp.id('arif'), pg_temp.id('maya'), 'Second secret', now()), ('c0000000-0000-4000-8000-000000000003', pg_temp.id('rosa'), pg_temp.id('maya'), 'Third secret', now());
SELECT is((SELECT count(*) FROM claim_notification_emails()), 0::bigint, 'a new chat message is not emailed yet');
UPDATE messages SET is_read = true WHERE id = 'c0000000-0000-4000-8000-000000000003';
UPDATE notifications SET created_at = created_at - interval '11 minutes';
CREATE TEMP TABLE mail AS SELECT * FROM claim_notification_emails();
SELECT is((SELECT string_agg(email || ' ' || title || coalesce(message, ''), ';') FROM mail), 'maya@example.test New message from Arif Khan', 'after ten minutes: one per person, without the text, and none for what was read');
SELECT is((SELECT count(*) FROM claim_notification_emails()), 0::bigint, 'nothing is taken twice');
SELECT return_notification_email((SELECT id FROM mail));
SELECT is((SELECT count(*) FROM claim_notification_emails()), 1::bigint, 'a failed one comes back');
INSERT INTO notifications (user_id, type, title, link, created_at) VALUES (pg_temp.id('maya'), 'week_one', 'Old', '/me', now() - interval '3 days'), (pg_temp.id('maya'), 'request_interest', 'Read already', '/', now()), (pg_temp.id('maya'), 'moderation_notice', 'A warning', '/', now());
UPDATE notifications SET is_read = true WHERE title = 'Read already';
SELECT is((SELECT string_agg(title, ',') FROM claim_notification_emails()), 'A warning', 'not what is old or already read');

-- 7. Phones ----------------------------------------------------------------------------------------------
INSERT INTO device_tokens (token, user_id, platform) VALUES ('ExponentPushToken[test-p8]', pg_temp.id('maya'), 'ios');
INSERT INTO push_muted (user_id, topic) VALUES (pg_temp.id('maya'), 'streak');
DELETE FROM notifications;
INSERT INTO notifications (user_id, type, title, message, link) VALUES (pg_temp.id('maya'), 'announcement', 'News', 'Text', '/'), (pg_temp.id('maya'), 'streak_reminder', 'Streak', 'Text', '/'), (pg_temp.id('maya'), 'moderation_notice', 'A warning from PowerBase', 'Private words', '/');
SELECT is((SELECT string_agg(title || ':' || coalesce(body, 'no text'), ',' ORDER BY id) FROM claim_push_jobs()), 'News:Text,A warning from PowerBase:no text', 'new types reach phones, a muted topic does not, and a warning keeps its words off the lock screen');
INSERT INTO point_reports (user_id, message) VALUES (pg_temp.id('maya'), 'My points look wrong today.');
SELECT is(pg_temp.last('sara'), 'content_report|Points look wrong|/admin/points|true', 'admins also hear about a points report');

-- 8. Nobody else runs these --------------------------------------------------------------------------------
SELECT is((SELECT string_agg(p.proname, ', ') FROM pg_proc p WHERE pronamespace = 'public'::regnamespace AND proname IN ('send_announcements', 'remind_events', 'remind_streaks', 'run_alert_jobs', 'claim_notification_emails',
    'return_notification_email', 'delete_member_account', 'prepare_notification') AND (has_function_privilege('authenticated', oid, 'execute') OR has_function_privilege('anon', oid, 'execute'))), NULL, 'the jobs are closed to members');
SELECT is((SELECT string_agg(relname, ', ') FROM pg_class WHERE relname IN ('alert_rules', 'sent_reminders', 'file_deletions', 'removed_accounts', 'content_reports') AND (has_table_privilege('authenticated', oid, 'select') OR has_table_privilege('anon', oid, 'select'))), NULL, 'and so are their tables');
SELECT * FROM finish();
ROLLBACK;
