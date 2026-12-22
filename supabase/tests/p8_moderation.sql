-- P8: reports, decisions, blocked words and links. Run after a local reset.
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
SELECT is((SELECT string_agg(kind || ':' || status, ',' ORDER BY kind, status) FROM content_reports), 'comment:handled,member:dismissed,message:open,post:open,post:open', 'demo reports in every state');
SELECT is((SELECT count(*) FROM comments WHERE hidden_at IS NOT NULL), 1::bigint, 'one demo comment is hidden');
DELETE FROM content_reports; DELETE FROM moderation_log; DELETE FROM notifications;
INSERT INTO posts (id, group_id, author_id, title, content, created_at) VALUES ('a0000000-0000-4000-8000-000000000001', pg_temp.id('mibl'), pg_temp.id('omar'), 'Cheap roofs', '<p>Call me for a roof</p>', now());
INSERT INTO comments (id, post_id, author_id, content) VALUES ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', pg_temp.id('ben'), 'How much for a small roof in Lansing?');
INSERT INTO messages (id, sender_id, recipient_id, content, created_at)
SELECT ('c0000000-0000-4000-8000-00000000000' || n)::uuid, CASE WHEN n % 2 = 1 THEN pg_temp.id('omar') ELSE pg_temp.id('ben') END, CASE WHEN n % 2 = 1 THEN pg_temp.id('ben') ELSE pg_temp.id('omar') END, 'Line ' || n, now() + n * interval '1 second' FROM generate_series(1, 9) n;
DELETE FROM notifications;

-- 1. Reporting -----------------------------------------------------------------
SET LOCAL ROLE authenticated;
SELECT pg_temp.become('ben');
SELECT lives_ok($$ SELECT report_item('post', 'a0000000-0000-4000-8000-000000000001', 'spam', '  He posts this every day.  ') $$, 'a member reports a post');
SELECT throws_ok($$ SELECT report_item('post', 'a0000000-0000-4000-8000-000000000001', 'other') $$, 'You already reported this', 'once per item');
SELECT throws_ok($$ SELECT report_item('comment', 'b0000000-0000-4000-8000-000000000001', 'spam') $$, 'You cannot report yourself', 'not their own words');
SELECT throws_ok($$ SELECT report_item('post', gen_random_uuid(), 'spam') $$, 'This is no longer available', 'nothing that does not exist');
SELECT throws_ok($$ SELECT report_item('post', 'a0000000-0000-4000-8000-000000000001', 'boring') $$, 'Choose a reason', 'with a reason from the list');
SELECT throws_ok($$ SELECT report_item('league', pg_temp.id('mibl'), 'spam') $$, 'Choose what to report', 'and a kind from the list');
SELECT lives_ok($$ SELECT report_item('message', 'c0000000-0000-4000-8000-000000000005', 'harassment') $$, 'a chat message');
SELECT lives_ok($$ SELECT report_item('member', pg_temp.id('omar'), 'scam') $$, 'a member');
SELECT throws_like($$ SELECT * FROM content_reports $$, '%permission denied%', 'members cannot read reports');
SELECT throws_like($$ INSERT INTO content_reports (kind, target_id, reason) VALUES ('post', gen_random_uuid(), 'spam') $$, '%permission denied%', 'or write them directly');
SELECT pg_temp.become('ella');
SELECT lives_ok($$ SELECT report_item('post', 'a0000000-0000-4000-8000-000000000001', 'scam') $$, 'a second member reports the same post');
SELECT throws_ok($$ SELECT report_item('message', 'c0000000-0000-4000-8000-000000000003', 'spam') $$, 'This is no longer available', 'nobody reports, or tests for, a chat of others');
SELECT lives_ok($$ SELECT report_item('comment', (SELECT id FROM comments WHERE recording_id IS NOT NULL AND author_id <> auth.uid() LIMIT 1), 'other') $$, 'a comment under a lesson');
SELECT pg_temp.become('jules');
SELECT throws_ok($$ SELECT report_item('member', pg_temp.id('omar'), 'spam') $$, 'Sign in to continue', 'someone waiting for approval cannot report');
SELECT pg_temp.become('omar');
SELECT throws_ok($$ SELECT admin_reports() $$, 'Admin required', 'the reported member cannot open the queue');
SELECT throws_ok($$ SELECT moderate_item('post', 'a0000000-0000-4000-8000-000000000001', 'dismiss', 'I am fine') $$, 'Admin required', 'or decide');
SELECT is((SELECT count(*) FROM moderation_log), 0::bigint, 'or read the log');
SELECT is((SELECT count(*) FROM notifications), 0::bigint, 'and is told nothing');
RESET ROLE;
SELECT is((SELECT count(*) FROM content_reports WHERE snapshot::text ~ 'Ben|Ella'), 0::bigint, 'what is stored does not name who reported');
SELECT is((SELECT note FROM content_reports WHERE kind = 'post' AND reporter_id = pg_temp.id('ben')), 'He posts this every day.', 'the note is tidied');
SELECT is(pg_temp.alerts('sara', 'content_report'), 1::bigint, 'five reports are one unread alert for an admin');
SELECT is((SELECT jsonb_agg(line ->> 'content') FROM content_reports, jsonb_array_elements(snapshot -> 'context') line WHERE kind = 'message'), '["Line 3", "Line 4", "Line 5", "Line 6", "Line 7"]'::jsonb, 'a chat report holds two messages before and two after, no more');
SELECT ok((SELECT snapshot ->> 'content' = 'Line 5' AND (snapshot -> 'context' -> 2 ->> 'reported')::boolean AND NOT (snapshot -> 'context' -> 2 ->> 'from_reporter')::boolean FROM content_reports WHERE kind = 'message'), 'and says which one');
SET LOCAL ROLE authenticated;
SELECT pg_temp.become('sara');
SELECT is((SELECT count(*) FROM messages WHERE 'Line 1' = content), 0::bigint, 'an admin does not get the chat itself');

-- 2. The queue -------------------------------------------------------------------
SELECT is((SELECT (q ->> 'open') || ' ' || jsonb_array_length(q -> 'rows') FROM admin_reports() q), '4 4', 'one row per item');
CREATE TEMP TABLE queue AS SELECT x FROM jsonb_array_elements((SELECT admin_reports() -> 'rows')) x;
SELECT is((SELECT x ->> 'reports' FROM queue WHERE x ->> 'kind' = 'post'), '2', 'both reports are on the post');
SELECT is((SELECT string_agg(b -> 'reporter' ->> 'username', ',' ORDER BY b -> 'reporter' ->> 'username') FROM queue, jsonb_array_elements(x -> 'by') b WHERE x ->> 'kind' = 'post'), 'ben,ella', 'admins see who reported');
SELECT is((SELECT x -> 'member' ->> 'username' FROM queue WHERE x ->> 'kind' = 'message'), 'omar', 'and about whom');
SELECT ok((SELECT x ->> 'link' LIKE '/classrooms/sales-basics?lesson=%' FROM queue WHERE x ->> 'kind' = 'comment'), 'a lesson comment links to its lesson');
RESET ROLE;
UPDATE posts SET content = '<p>Lovely weather</p>' WHERE id = 'a0000000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT is((SELECT x -> 'snapshot' ->> 'content' || ' ' || (x ->> 'state') FROM jsonb_array_elements((SELECT admin_reports() -> 'rows')) x WHERE x ->> 'kind' = 'post'), '<p>Call me for a roof</p> edited', 'editing later does not change the evidence');

-- 3. Hiding, with points -----------------------------------------------------------
RESET ROLE;
SELECT set_config('test.omar_before', member_points(pg_temp.id('omar'))::text, true);
SELECT ok(current_setting('test.omar_before')::int >= 5, 'the post earned points');
DELETE FROM notifications;
INSERT INTO notifications (user_id, type, title, message, link, actor_id, source_id) VALUES (pg_temp.id('ben'), 'announcement', 'x', 'Call me for a roof', '/post/a0000000-0000-4000-8000-000000000001', NULL, 'a0000000-0000-4000-8000-000000000001');
SET LOCAL ROLE authenticated;
SELECT throws_ok($$ SELECT moderate_item('post', 'a0000000-0000-4000-8000-000000000001', 'hide', ' ') $$, 'Give a reason of 3 to 200 characters', 'every decision needs a reason');
SELECT lives_ok($$ SELECT moderate_item('post', 'a0000000-0000-4000-8000-000000000001', 'hide', 'Advertising again and again') $$, 'an admin hides the post');
SELECT throws_like($$ SELECT moderate_item('post', 'a0000000-0000-4000-8000-000000000001', 'hide', 'Again') $$, 'This post is already hidden%', 'once');
SELECT is((SELECT action || '|' || reason || '|' || (admin_id = auth.uid()) || '|' || (member_id = pg_temp.id('omar')) FROM moderation_log), 'hidden|Advertising again and again|true|true', 'the log has the action, the reason, the admin and the member');
SELECT is((SELECT count(*) FROM jsonb_array_elements(admin_reports() -> 'rows') x WHERE x ->> 'kind' = 'post'), 0::bigint, 'the report leaves the open list');
SELECT is((SELECT x -> 'decisions' -> 0 ->> 'admin' FROM jsonb_array_elements(admin_reports('closed') -> 'rows') x WHERE x ->> 'kind' = 'post'), 'Sara Ali', 'and is under Handled, with the decision');
RESET ROLE;
SELECT is(member_points(pg_temp.id('omar')), current_setting('test.omar_before')::int - 5, 'the points go back');
SELECT is((SELECT count(*) FROM notifications WHERE message LIKE '%roof%'), 0::bigint, 'alerts that repeat the text are gone');
SELECT is((SELECT title || '|' || message || '|' || link FROM notifications WHERE user_id = pg_temp.id('omar')), 'Your post was hidden|Advertising again and again|/post/a0000000-0000-4000-8000-000000000001', 'the writer reads why');
SELECT is((SELECT count(*) FROM point_activities WHERE user_id = pg_temp.id('ben') AND action_type = 'points_reversed'), 0::bigint, 'the member who commented keeps their points');
SET LOCAL ROLE authenticated;
SELECT lives_ok($$ SELECT moderate_item('post', 'a0000000-0000-4000-8000-000000000001', 'restore', 'It was his first post') $$, 'showing it again');
RESET ROLE;
SELECT is(member_points(pg_temp.id('omar')), current_setting('test.omar_before')::int, 'brings the points back');
SELECT is((SELECT hidden_at FROM posts WHERE id = 'a0000000-0000-4000-8000-000000000001'), NULL, 'and the post');
SET LOCAL ROLE authenticated;
SELECT lives_ok($$ SELECT moderate_item('comment', 'b0000000-0000-4000-8000-000000000001', 'hide', 'Off topic here') $$, 'hiding also works without a report');
SELECT throws_ok($$ SELECT moderate_item('member', pg_temp.id('omar'), 'hide', 'Not possible') $$, 'Only posts and comments can be hidden', 'a member is not hidden');

-- 4. Warnings, removals, and the record -----------------------------------------------
SELECT lives_ok($$ SELECT moderate_item('message', 'c0000000-0000-4000-8000-000000000005', 'warn', 'Please stay friendly in chats') $$, 'a warning for a chat message');
SELECT is((SELECT count(*) FROM jsonb_array_elements(admin_reports() -> 'rows') x WHERE x ->> 'kind' = 'message'), 0::bigint, 'closes that report');
SELECT is((SELECT x -> 'member' ->> 'warnings' FROM jsonb_array_elements(admin_reports() -> 'rows') x WHERE x ->> 'kind' = 'member'), '1', 'the next report shows the earlier warning');
SELECT lives_ok($$ SELECT moderate_item('member', pg_temp.id('omar'), 'remove', 'Asked members for cash') $$, 'removing the member');
SELECT is((SELECT is_banned || '|' || ban_reason FROM profiles WHERE username = 'omar'), 'true|Asked members for cash', 'uses the ban, with the reason');
SELECT throws_ok($$ SELECT moderate_item('member', pg_temp.id('omar'), 'remove', 'Again') $$, 'This member is already removed', 'once');
SELECT is((SELECT string_agg(l ->> 'action', ',') FROM jsonb_array_elements(admin_moderation_log(pg_temp.id('omar')) -> 'rows') l), 'removed,warned,restored,hidden', 'one member''s record, newest first, each once');
SELECT throws_like($$ DELETE FROM moderation_log $$, '%permission denied%', 'nobody erases the log');
SELECT throws_like($$ UPDATE moderation_log SET reason = 'x' $$, '%permission denied%', 'or rewrites it');
SELECT lives_ok($$ UPDATE profiles SET is_banned = false, ban_reason = NULL, banned_by = NULL, banned_at = NULL WHERE username = 'omar' $$, 'letting someone back in on the Users page');
SELECT lives_ok($$ SELECT ban_user(pg_temp.id('omar'), auth.uid(), 'Cooling down', interval '1 day') $$, 'or suspending them there');
SELECT is((SELECT string_agg(l ->> 'action', ',') FROM jsonb_array_elements(admin_moderation_log(pg_temp.id('omar')) -> 'rows') l), 'suspended,readmitted,removed,warned,restored,hidden', 'is in the same record');
SELECT pg_temp.become('ben');
SELECT lives_ok($$ SELECT report_item('member', pg_temp.id('sara'), 'other', 'She removed my friend') $$, 'an admin can be reported too');
RESET ROLE;
SELECT is(pg_temp.alerts('sara', 'content_report'), 0::bigint, 'she is not alerted about herself');
SET LOCAL ROLE authenticated;
SELECT pg_temp.become('sara');
SELECT ok((SELECT (x ->> 'about_me')::boolean AND x -> 'by' -> 0 -> 'reporter' = 'null'::jsonb FROM jsonb_array_elements(admin_reports() -> 'rows') x WHERE x -> 'member' ->> 'username' = 'sara'), 'she sees the report, not who sent it');
SELECT throws_ok($$ SELECT moderate_item('member', auth.uid(), 'dismiss', 'I am fine') $$, 'Another admin has to decide about you', 'and cannot decide');
RESET ROLE;
SELECT pg_temp.become('');
UPDATE profiles SET role = 'moderator' WHERE username = 'noah';
SET LOCAL ROLE authenticated;
SELECT pg_temp.become('noah');
SELECT throws_ok($$ SELECT admin_reports() $$, 'Admin required', 'moderators do not review reports in version 1');
SELECT throws_ok($$ SELECT moderate_item('member', pg_temp.id('ben'), 'warn', 'Hello there') $$, 'Admin required', 'or warn');
SELECT is((SELECT count(*) FROM moderation_log), 0::bigint, 'or read the log');
RESET ROLE;
SELECT pg_temp.become('');
UPDATE profiles SET role = 'user' WHERE username = 'noah';
INSERT INTO content_reports (reporter_id, kind, target_id, reason) SELECT pg_temp.id('leo'), 'post', gen_random_uuid(), 'spam' FROM generate_series(1, 20);
SET LOCAL ROLE authenticated;
SELECT pg_temp.become('leo');
SELECT throws_ok($$ SELECT report_item('member', pg_temp.id('ben'), 'spam') $$, 'You sent 20 reports today. Try again tomorrow', 'twenty reports a day');

-- 5. Blocked words -------------------------------------------------------------------
SELECT pg_temp.become('maya');
SELECT throws_ok($$ INSERT INTO posts (group_id, author_id, content) VALUES (pg_temp.id('sflbl'), auth.uid(), '<p>What a load of BullShit</p>') $$, 'Please leave out "bullshit". That word is not allowed here.', 'a post, in capitals');
SELECT throws_like($$ INSERT INTO posts (group_id, author_id, title, content) VALUES (pg_temp.id('sflbl'), auth.uid(), 'Shit happens', 'Fine') $$, 'Please leave out "shit"%', 'its title');
SELECT throws_like($$ SELECT create_post(pg_temp.id('sflbl'), NULL, '<p>sh<b>it</b></p>') $$, 'Please leave out "shit"%', 'also split by formatting, from the phone app');
SELECT throws_like($$ INSERT INTO posts (group_id, author_id, content) VALUES (pg_temp.id('sflbl'), auth.uid(), '<p>Oh</p><p>shit</p><p>no</p>') $$, 'Please leave out "shit"%', 'or alone in a paragraph');
SELECT throws_like($$ INSERT INTO comments (post_id, author_id, content) SELECT id, auth.uid(), 'kill   yourself' FROM posts LIMIT 1 $$, 'Please leave out "kill yourself"%', 'a comment, and a phrase with extra spaces');
SELECT throws_like($$ SELECT send_message(pg_temp.id('rosa'), 'you bitch') $$, 'Please leave out "bitch"%', 'a chat message');
SELECT lives_ok($$ INSERT INTO posts (id, group_id, author_id, content) VALUES ('a0000000-0000-4000-8000-000000000002', pg_temp.id('sflbl'), auth.uid(), 'Shiitake from Scunthorpe, class A') $$, 'only whole words count');
SELECT throws_like($$ UPDATE posts SET content = 'Oh shit' WHERE id = 'a0000000-0000-4000-8000-000000000002' $$, 'Please leave out "shit"%', 'editing is checked too');
SELECT throws_like($$ UPDATE comments SET content = 'Oh shit' WHERE author_id = auth.uid() $$, 'Please leave out "shit"%', 'for comments as well');
SELECT is((SELECT count(*) FROM blocked_words), 0::bigint, 'members cannot read the list');
SELECT throws_like($$ INSERT INTO blocked_words (word) VALUES ('arif') $$, '%row-level security%', 'or add to it');
SELECT pg_temp.become('sara');
SELECT ok((SELECT count(*) FROM blocked_words) > 10, 'admins read it');
SELECT lives_ok($$ INSERT INTO blocked_words (word) VALUES ('c++ guru x') $$, 'and add a word');
SELECT throws_like($$ INSERT INTO blocked_words (word) VALUES ('Capital') $$, '%check constraint%', 'in small letters');
DELETE FROM blocked_words WHERE word = 'bitch';
SELECT pg_temp.become('maya');
SELECT throws_like($$ SELECT send_message(pg_temp.id('rosa'), 'our C++ guru x') $$, 'Please leave out%', 'the new word works, signs and all');
SELECT lives_ok($$ SELECT send_message(pg_temp.id('rosa'), 'she is a bitch') $$, 'a removed word is allowed again');

-- 6. Links are earned ------------------------------------------------------------------
SELECT throws_ok($$ INSERT INTO posts (group_id, author_id, content) VALUES (pg_temp.id('sflbl'), auth.uid(), '<p>See <a href="https://cafe.example/menu">my menu</a></p>') $$, 'Links are for badge holders and admins. Take the link out to send this.', 'a member cannot link out of a post');
SELECT throws_like($$ INSERT INTO posts (group_id, author_id, content) VALUES (pg_temp.id('sflbl'), auth.uid(), 'Go to mycafe.com today') $$, 'Links are for%', 'also without https');
SELECT throws_like($$ INSERT INTO comments (post_id, author_id, content) VALUES ('a0000000-0000-4000-8000-000000000002', auth.uid(), 'www.mycafe.com') $$, 'Links are for%', 'or move it to a comment');
SELECT throws_like($$ UPDATE posts SET content = 'http://mycafe.com' WHERE id = 'a0000000-0000-4000-8000-000000000002' $$, 'Links are for%', 'or add it later');
SELECT lives_ok($$ UPDATE posts SET content = 'Write to maya@example.test, or see <a href="/leagues/sflbl">our league</a> at http://localhost:5175/' WHERE id = 'a0000000-0000-4000-8000-000000000002' $$, 'an email address and links inside PowerBase are fine');
SELECT lives_ok($$ SELECT send_message(pg_temp.id('rosa'), 'My menu: https://cafe.example/menu') $$, 'chat is private, so links are free there');
SELECT pg_temp.become('arif');
SELECT lives_ok($$ INSERT INTO posts (group_id, author_id, content) VALUES (pg_temp.id('sflbl'), auth.uid(), 'My films: https://films.example') $$, 'a badge holder may link');
SELECT lives_ok($$ INSERT INTO comments (post_id, author_id, content) VALUES ('a0000000-0000-4000-8000-000000000002', auth.uid(), 'Like this one: films.example.com') $$, 'also in a comment');
SELECT pg_temp.become('sara');
SELECT lives_ok($$ INSERT INTO posts (group_id, author_id, content) VALUES (pg_temp.id('mibl'), auth.uid(), 'https://city.example') $$, 'and so may an admin');
RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
