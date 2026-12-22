-- P5: point rules, caps, reversals, streaks, checklist and what admins can do.
-- Run against a freshly seeded database after create-local-admin.sh. Rolls back.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT no_plan();

CREATE FUNCTION pg_temp.member(p_handle text) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE uid uuid := gen_random_uuid();
BEGIN
    INSERT INTO auth.users (id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
    VALUES (uid,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',p_handle||'@p5.example.test',now(),'{}',
        jsonb_build_object('username',p_handle,'display_name',initcap(p_handle)),now(),now());
    UPDATE profiles SET member_status='approved', approved_at=now()-interval '60 days' WHERE id=uid;
    INSERT INTO group_members (user_id,group_id) SELECT uid,id FROM groups WHERE slug IN ('esmg','sales-basics');
    RETURN uid;
END $$;
CREATE TEMP TABLE t AS SELECT
    pg_temp.member('p5_ana') AS ana, pg_temp.member('p5_bob') AS bob, pg_temp.member('p5_cal') AS cal,
    pg_temp.member('p5_dee') AS dee, pg_temp.member('p5_eve') AS eve, pg_temp.member('p5_fay') AS fay,
    (SELECT id FROM profiles WHERE username='sara') AS sara,
    (SELECT id FROM groups WHERE slug='esmg') AS league,
    (SELECT id FROM groups WHERE slug='sales-basics') AS room,
    (SELECT id FROM recordings WHERE title='Ask before you pitch') AS lesson,
    gen_random_uuid() AS host, gen_random_uuid() AS forged;
GRANT SELECT ON t TO authenticated, anon;
CREATE FUNCTION pg_temp.login(p_user uuid) RETURNS void LANGUAGE sql AS $$ SELECT set_config('request.jwt.claim.sub',COALESCE(p_user::text,''),true) $$;
CREATE FUNCTION pg_temp.pts(p_user uuid) RETURNS integer LANGUAGE sql SECURITY DEFINER AS $$ SELECT public.member_points(p_user) $$;
CREATE FUNCTION pg_temp.streak(p_user uuid) RETURNS integer LANGUAGE sql SECURITY DEFINER AS $$ SELECT COALESCE((SELECT current_streak FROM public.member_streaks WHERE user_id=p_user),0) $$;
-- A post written at a given New York time (the owner may set the time, a client may not).
CREATE FUNCTION pg_temp.post_at(p_user uuid, p_local timestamp) RETURNS uuid LANGUAGE sql AS $$
    INSERT INTO public.posts (author_id,group_id,content,created_at)
    SELECT p_user,league,'A post on a past day',p_local AT TIME ZONE 'America/New_York' FROM t RETURNING id $$;

-- Days ------------------------------------------------------------------------------
SELECT is(et_day('2026-01-15 04:59+00'),'2026-01-14'::date,'winter: 04:59 UTC is still the day before');
SELECT is(et_day('2026-01-15 05:00+00'),'2026-01-15'::date,'winter: the day starts at 05:00 UTC');
SELECT is(et_day('2026-07-15 04:00+00'),'2026-07-15'::date,'summer: the day starts at 04:00 UTC');
SELECT is(et_midnight('2026-03-09')-et_midnight('2026-03-08'),interval '23 hours','the day the clocks go forward has 23 hours');
SELECT is(et_midnight('2026-11-02')-et_midnight('2026-11-01'),interval '25 hours','the day they go back has 25');
SELECT is(et_week('2026-12-28 04:59+00'),'2026-12-21'::date,'Sunday night belongs to the old week');
SELECT is(et_week('2026-12-28 05:00+00'),'2026-12-28'::date,'Monday 00:00 ET starts the new one');

-- Visible text ------------------------------------------------------------------------
SELECT is(visible_text('<p>Hi <strong>there</strong></p>'),'Hi there','tags are not text');
SELECT is(visible_text('  a'||repeat(' ',30)||'b  '),'a b','spaces count once and the ends are trimmed');
SELECT is(visible_text(repeat('&nbsp;',40)),'','non-breaking spaces are not text');
SELECT is(visible_text(repeat(U&'\200B',40)),'','zero-width characters are not text');
SELECT is(visible_text('<!-- a long hidden comment here -->ok<script>var hidden = 1;</script>'),'ok','hidden markup is not text');
SELECT is(visible_text('5 < 6 and 7 > 2'),'5 < 6 and 7 > 2','a plain less-than sign stays');
SELECT is(length(visible_text('&amp;&amp;')),2,'an entity is one character');

-- Posts ---------------------------------------------------------------------------------
INSERT INTO posts (id,author_id,group_id,content) SELECT host,dee,league,'The post everyone answers' FROM t;
SELECT pg_temp.login((SELECT ana FROM t));
SET LOCAL ROLE authenticated;
INSERT INTO posts (id,author_id,group_id,content,created_at,is_welcome) SELECT forged,ana,league,'First post',now()-interval '3 days',true FROM t;
SELECT is(pg_temp.pts((SELECT ana FROM t)),5,'a post earns 5');
SELECT is((SELECT created_at FROM posts WHERE id=(SELECT forged FROM t)),now(),'a client cannot choose the day of a post');
SELECT is((SELECT is_welcome FROM posts WHERE id=(SELECT forged FROM t)),false,'or make it the welcome post');
SELECT throws_ok($$UPDATE posts SET is_welcome=true WHERE id=(SELECT forged FROM t)$$,'P0001',NULL,'not by editing it either');
UPDATE posts SET created_at=now()-interval '5 days' WHERE id=(SELECT forged FROM t);
SELECT is((SELECT created_at FROM posts WHERE id=(SELECT forged FROM t)),now(),'and the day cannot be changed later');
SELECT is((SELECT count(*) FROM point_activities WHERE action_type='streak_bonus'),0::bigint,'no bonus row on day 1');
SELECT results_eq($$SELECT current_streak,longest_streak,last_post_day FROM member_streaks$$,$$SELECT 1,1,et_day(now())$$,'the streak is 1');
SELECT results_eq($$SELECT key FROM achievements$$,ARRAY['first_post'],'first post achievement');
SELECT results_eq($$SELECT step_key FROM checklist_progress$$,ARRAY['intro_post'],'the intro step is ticked');
INSERT INTO posts (author_id,group_id,content) SELECT ana,league,'Second' FROM t;
INSERT INTO posts (author_id,group_id,content) SELECT ana,room,'Third, in a class' FROM t;
SELECT is(pg_temp.pts((SELECT ana FROM t)),15,'three posts earn 15, class posts included');
INSERT INTO posts (author_id,group_id,content) SELECT ana,league,'Fourth' FROM t;
SELECT is(pg_temp.pts((SELECT ana FROM t)),15,'the fourth of the day earns nothing');
SELECT is((SELECT count(*) FROM achievements WHERE key='first_post'),1::bigint,'the first post counts once');

-- Comments -------------------------------------------------------------------------------
INSERT INTO comments (post_id,author_id,content) SELECT host,ana,'Nineteen characters' FROM t;
INSERT INTO comments (post_id,author_id,content) SELECT host,ana,'<p>Short</p>'||repeat('&nbsp;',30)||'<b></b>' FROM t;
INSERT INTO comments (post_id,author_id,content) SELECT forged,ana,'A long comment on my own post' FROM t;
SELECT is(pg_temp.pts((SELECT ana FROM t)),15,'19 characters, padding, and a comment on your own post earn nothing');
INSERT INTO comments (post_id,author_id,content) SELECT host,ana,'<p>Twenty characters !!</p>' FROM t;
SELECT is(pg_temp.pts((SELECT ana FROM t)),23,'20 characters earn 3, and the first comment ever 5 more');
SELECT is((SELECT count(*) FROM achievements WHERE key='first_comment'),1::bigint,'first comment achievement');
INSERT INTO comments (recording_id,author_id,content) SELECT lesson,ana,'A question about this lesson' FROM t;
SELECT is(pg_temp.pts((SELECT ana FROM t)),26,'a lesson comment earns 3, with no second bonus');
SELECT is((SELECT group_id FROM point_activities WHERE action_type='comment_created' AND group_id=(SELECT room FROM t)),(SELECT room FROM t),'its row names the class');
INSERT INTO comments (post_id,author_id,content) SELECT host,ana,'Another useful comment '||n FROM t,generate_series(1,9) n;
SELECT is(pg_temp.pts((SELECT ana FROM t)),50,'ten comments a day count (8 more = 24), the eleventh does not');
INSERT INTO reactions (user_id,reactable_type,reactable_id,reaction_type) SELECT ana,'post',host,'like' FROM t;
SELECT is(pg_temp.pts((SELECT ana FROM t)),50,'a reaction earns nothing');
SELECT is(pg_temp.pts((SELECT dee FROM t)),5,'or gives anything to the author');
INSERT INTO lesson_completions (user_id,recording_id,module_id) SELECT t.ana,r.id,r.module_id FROM t JOIN recordings r ON r.id=t.lesson;
SELECT is(pg_temp.pts((SELECT ana FROM t)),50,'finishing a lesson earns nothing');
INSERT INTO event_attendees (event_id,user_id,status) SELECT e.id,t.ana,'going' FROM events e,t WHERE e.title='Welcome call for new members';
SELECT is(pg_temp.pts((SELECT ana FROM t)),50,'answering an event earns nothing');
SELECT throws_ok($$UPDATE comments SET post_id=(SELECT forged FROM t) WHERE author_id=auth.uid() AND content LIKE 'Another useful comment 1'$$,'P0001',NULL,'a comment cannot move to another post');
SELECT is((SELECT total FROM my_points()),50,'my_points gives the total');
SELECT is((SELECT this_week FROM my_points()),50,'and this week');

-- What a member cannot do ------------------------------------------------------------------
SELECT throws_ok($$INSERT INTO point_activities (user_id,action_type,points) VALUES (auth.uid(),'manual_adjustment',500)$$,'42501',NULL,'cannot insert points');
SELECT throws_ok($$UPDATE point_activities SET points=500$$,'42501',NULL,'cannot edit points');
SELECT throws_ok($$DELETE FROM point_activities$$,'42501',NULL,'cannot delete points');
SELECT throws_ok($$SELECT award_points(auth.uid(),'manual_adjustment',500)$$,'42501','Admin required','Roost''s award_points refuses');
SELECT throws_ok($$SELECT admin_adjust_points(auth.uid(),500,'For me please')$$,'42501','Admin required','so does the adjustment');
SELECT throws_ok($$SELECT admin_restore_streak(auth.uid(),'For me please')$$,'42501','Admin required','and the streak restore');
SELECT throws_ok($$SELECT admin_member_points((SELECT bob FROM t))$$,'42501','Admin required','and reading another member''s totals');
SELECT throws_ok($$SELECT set_welcome_post((SELECT forged FROM t),true)$$,'42501','Admin required','and choosing the welcome post');
SELECT throws_ok($$SELECT award_achievement(auth.uid(),'streak_30')$$,'42501',NULL,'cannot award a badge');
SELECT throws_ok($$SELECT complete_checklist_step(auth.uid(),'basic_listing')$$,'42501',NULL,'cannot tick a step');
SELECT throws_ok($$SELECT restore_content_points((SELECT forged FROM t))$$,'42501',NULL,'cannot restore points');
SELECT throws_ok($$SELECT reverse_content_points((SELECT host FROM t))$$,'42501',NULL,'cannot take points from others');
SELECT throws_ok($$SELECT refresh_member_streak(auth.uid(),'2020-01-01')$$,'42501',NULL,'cannot rewrite a streak');
SELECT throws_ok($$SELECT close_finished_weeks()$$,'42501',NULL,'cannot close a week');
SELECT throws_ok($$SELECT run_week_one_checks()$$,'42501',NULL,'cannot run the week-one check');
SELECT throws_ok($$INSERT INTO achievements (user_id,key) VALUES (auth.uid(),'streak_30')$$,'42501',NULL,'cannot insert achievements');
SELECT throws_ok($$UPDATE member_streaks SET current_streak=99$$,'42501',NULL,'cannot edit a streak');
SELECT throws_ok($$INSERT INTO checklist_progress (user_id,step_key) VALUES (auth.uid(),'read_rules')$$,'42501',NULL,'cannot insert checklist steps');
SELECT throws_ok($$INSERT INTO streak_restores (user_id,day) VALUES (auth.uid(),current_date-1)$$,'42501',NULL,'cannot excuse a day');
SELECT throws_ok($$SELECT * FROM week_boards$$,'42501',NULL,'cannot read the internal board');
SELECT is((SELECT count(*) FROM point_activities WHERE user_id<>auth.uid()),0::bigint,'sees only own points');
SELECT is((SELECT count(*) FROM achievements WHERE user_id<>auth.uid()),0::bigint,'only own achievements');
SELECT is((SELECT count(*) FROM member_streaks WHERE user_id<>auth.uid()),0::bigint,'only own streak');
SELECT is((SELECT count(*) FROM checklist_progress WHERE user_id<>auth.uid()),0::bigint,'only own checklist');
SELECT is((SELECT count(*) FROM points_admin_log),0::bigint,'no admin log');
SELECT is((SELECT count(*) FROM week_one_actions),0::bigint,'no week-one decisions');
RESET ROLE;
SET LOCAL ROLE anon;
SELECT throws_ok($$SELECT * FROM leaderboard_weekly$$,'42501',NULL,'signed out: no weekly board');
SELECT throws_ok($$SELECT * FROM leaderboard_all_time$$,'42501',NULL,'no all-time board');
SELECT throws_ok($$SELECT * FROM point_activities$$,'42501',NULL,'no points');
RESET ROLE;
SELECT pg_temp.login((SELECT id FROM profiles WHERE username='jules'));
SET LOCAL ROLE authenticated;
SELECT is((SELECT count(*) FROM leaderboard_all_time),0::bigint,'an applicant sees no board');
SELECT is((SELECT count(*) FROM leaderboard_weekly),0::bigint,'neither week nor all time');
SELECT lives_ok($$SELECT mark_rules_read()$$,'but may read the rules while waiting');
SELECT throws_ok($$SELECT report_points('My points look wrong today')$$,'42501',NULL,'and cannot file a report yet');
RESET ROLE;

-- Deleting: comments and the first comment bonus ----------------------------------------------
SELECT pg_temp.login((SELECT bob FROM t));
SET LOCAL ROLE authenticated;
INSERT INTO comments (post_id,author_id,content) SELECT host,bob,'My very first comment here' FROM t;
SELECT is(pg_temp.pts((SELECT bob FROM t)),8,'first comment: 3 + 5');
DELETE FROM comments WHERE author_id=auth.uid();
SELECT is(pg_temp.pts((SELECT bob FROM t)),0,'deleting it takes back exactly 8');
SELECT results_eq($$SELECT r.points,o.action_type::text FROM point_activities r JOIN point_activities o ON o.id=r.reference_id WHERE r.action_type='points_reversed' ORDER BY r.points$$,
    $$VALUES (-5,'first_comment_bonus'),(-3,'comment_created')$$,'each reversal points at its original row');
INSERT INTO comments (post_id,author_id,content) SELECT host,bob,'My second first comment here' FROM t;
SELECT is(pg_temp.pts((SELECT bob FROM t)),8,'the next comment earns the bonus again, so the member never holds it twice');
INSERT INTO comments (post_id,author_id,content) SELECT host,bob,'And one more after that one' FROM t;
SELECT is(pg_temp.pts((SELECT bob FROM t)),11,'and only once');
DO $$ BEGIN FOR i IN 1..12 LOOP
    INSERT INTO comments (post_id,author_id,content) SELECT host,bob,'Write, delete and repeat it' FROM t;
    DELETE FROM comments WHERE author_id=auth.uid() AND content='Write, delete and repeat it';
END LOOP; END $$;
SELECT is(pg_temp.pts((SELECT bob FROM t)),11,'write and delete, twelve times: nothing gained');
INSERT INTO comments (post_id,author_id,content) SELECT host,bob,'A real one after all of that' FROM t;
SELECT is(pg_temp.pts((SELECT bob FROM t)),11,'and the deleted comments used up the ten of today');
RESET ROLE;

-- Deleting: posts, the daily cap and the streak bonus -------------------------------------------
SELECT pg_temp.post_at((SELECT cal FROM t),(et_day(now())-2)+time '12:00');
SELECT pg_temp.post_at((SELECT cal FROM t),(et_day(now())-1)+time '12:00');
SELECT pg_temp.login((SELECT cal FROM t));
SET LOCAL ROLE authenticated;
SELECT is(pg_temp.pts((SELECT cal FROM t)),11,'day 1 pays 5, day 2 pays 6');
INSERT INTO posts (author_id,group_id,content) SELECT cal,league,'Today, with a typo' FROM t;
SELECT is(pg_temp.pts((SELECT cal FROM t)),18,'day 3 pays 7');
SELECT is(pg_temp.streak((SELECT cal FROM t)),3,'streak 3');
DELETE FROM posts WHERE content='Today, with a typo';
SELECT is(pg_temp.pts((SELECT cal FROM t)),11,'deleting it takes 5 and the bonus of 2');
SELECT is(pg_temp.streak((SELECT cal FROM t)),2,'and today is no longer a streak day');
INSERT INTO posts (author_id,group_id,content) SELECT cal,league,'Today, corrected' FROM t;
SELECT is(pg_temp.pts((SELECT cal FROM t)),18,'posting it again pays 7 again');
SELECT is(pg_temp.streak((SELECT cal FROM t)),3,'and brings the streak back');
INSERT INTO posts (author_id,group_id,content) SELECT cal,league,'Third counted post' FROM t;
SELECT is(pg_temp.pts((SELECT cal FROM t)),23,'another post pays a flat 5');
DELETE FROM posts WHERE content='Third counted post';
INSERT INTO posts (author_id,group_id,content) SELECT cal,league,'Over the cap' FROM t;
SELECT is(pg_temp.pts((SELECT cal FROM t)),18,'a deleted post keeps its place in the three of the day');
RESET ROLE;
SELECT is(pg_temp.pts((SELECT cal FROM t)),(SELECT sum(points)::int FROM point_activities WHERE user_id=(SELECT cal FROM t)),'the history adds up to the total');

-- Hiding and showing (P8), never twice ---------------------------------------------------------
CREATE TEMP TABLE c AS SELECT id FROM posts WHERE content='Today, corrected';
SELECT is(reverse_content_points((SELECT id FROM c),'Hidden by a moderator'),7,'hiding takes 7');
SELECT is(reverse_content_points((SELECT id FROM c),'Hidden by a moderator'),0,'hiding again takes nothing');
SELECT is(pg_temp.streak((SELECT cal FROM t)),2,'the streak follows');
SELECT is(restore_content_points((SELECT id FROM c)),7,'showing it gives 7 back');
SELECT is(restore_content_points((SELECT id FROM c)),0,'once');
SELECT is(pg_temp.pts((SELECT cal FROM t)),18,'the total is as before');
SELECT is(pg_temp.streak((SELECT cal FROM t)),3,'and the streak');
SELECT is(reverse_content_points((SELECT id FROM c)),7,'it can be hidden again');
DELETE FROM posts WHERE id=(SELECT id FROM c);
SELECT is(pg_temp.pts((SELECT cal FROM t)),11,'deleting a hidden post does not take its points twice');
SELECT is(reverse_content_points(gen_random_uuid()),0,'unknown content: nothing happens');
SELECT is((SELECT count(*) FROM point_activities WHERE points<0 AND description LIKE 'Hidden by a moderator%' AND user_id=(SELECT cal FROM t)),2::bigint,'the reason is in the history');
-- Hidden, then reposted, then restored: the bonus of a day exists once.
SELECT pg_temp.login((SELECT fay FROM t));
SELECT pg_temp.post_at((SELECT fay FROM t),(et_day(now())-1)+time '12:00');
INSERT INTO posts (id,author_id,group_id,content) SELECT '00000000-0000-4000-8000-0000000000a1',fay,league,'Hidden by mistake' FROM t;
SELECT is(pg_temp.pts((SELECT fay FROM t)),11,'5, then 5 + 1');
SELECT reverse_content_points('00000000-0000-4000-8000-0000000000a1');
INSERT INTO posts (author_id,group_id,content) SELECT fay,league,'Posted instead' FROM t;
SELECT is(pg_temp.pts((SELECT fay FROM t)),11,'the new post earns the bonus of the day');
SELECT is(restore_content_points('00000000-0000-4000-8000-0000000000a1'),5,'restoring gives back 5, not a second bonus');
-- Sending a deleted post again with the same id earns nothing.
DELETE FROM posts WHERE id='00000000-0000-4000-8000-0000000000a1';
INSERT INTO posts (id,author_id,group_id,content) SELECT '00000000-0000-4000-8000-0000000000a1',fay,league,'Same id again' FROM t;
SELECT is(pg_temp.pts((SELECT fay FROM t)),11,'the same id cannot earn again');

-- Other people's comments under deleted content ---------------------------------------------------
INSERT INTO posts (id,author_id,group_id,content) SELECT '00000000-0000-4000-8000-0000000000b1',eve,league,'A post with answers' FROM t;
INSERT INTO comments (id,post_id,author_id,content) SELECT '00000000-0000-4000-8000-0000000000b2','00000000-0000-4000-8000-0000000000b1',fay,'A fair answer to this post' FROM t;
INSERT INTO comments (post_id,author_id,parent_comment_id,content) SELECT '00000000-0000-4000-8000-0000000000b1',fay,'00000000-0000-4000-8000-0000000000b2','My own reply to my answer' FROM t;
SELECT is(pg_temp.pts((SELECT fay FROM t)),22,'two comments and the first bonus: 11 + 11');
SELECT pg_temp.login((SELECT fay FROM t));
SET LOCAL ROLE authenticated;
DELETE FROM comments WHERE id='00000000-0000-4000-8000-0000000000b2';
SELECT is(pg_temp.pts((SELECT fay FROM t)),11,'deleting your own thread takes back all of it');
INSERT INTO comments (post_id,author_id,content) SELECT '00000000-0000-4000-8000-0000000000b1',fay,'A second fair answer here' FROM t;
SELECT is(pg_temp.pts((SELECT fay FROM t)),19,'a new comment: 3 + 5');
RESET ROLE;
SELECT pg_temp.login((SELECT eve FROM t));
SET LOCAL ROLE authenticated;
DELETE FROM posts WHERE id='00000000-0000-4000-8000-0000000000b1';
SELECT is(pg_temp.pts((SELECT eve FROM t)),0,'the author of the deleted post gives the 5 back');
SELECT is(pg_temp.pts((SELECT fay FROM t)),19,'the person who answered keeps their points');
RESET ROLE;

-- A deleted class keeps everyone's history.
INSERT INTO groups (id,slug,name,kind,created_by) SELECT '00000000-0000-4000-8000-0000000000c1','p5-class','P5 class','classroom',sara FROM t;
INSERT INTO posts (author_id,group_id,content) SELECT eve,'00000000-0000-4000-8000-0000000000c1','In a class that will go' FROM t;
SELECT is(pg_temp.pts((SELECT eve FROM t)),5,'a class post earns 5');
DELETE FROM groups WHERE id='00000000-0000-4000-8000-0000000000c1';
SELECT is(pg_temp.pts((SELECT eve FROM t)),5,'deleting the class does not take it back');

-- Deleting an account ----------------------------------------------------------------------------
SELECT lives_ok($$DELETE FROM auth.users WHERE id=(SELECT dee FROM t)$$,'an account with points can be deleted');
SELECT is((SELECT count(*) FROM point_activities WHERE user_id=(SELECT dee FROM t)),0::bigint,'its points go with it');
SELECT is(pg_temp.pts((SELECT ana FROM t)),50,'and the people who commented on its posts keep theirs');

-- Streaks ------------------------------------------------------------------------------------------
CREATE TEMP TABLE s AS SELECT pg_temp.member('p5_gus') AS gus, pg_temp.member('p5_hal') AS hal, pg_temp.member('p5_ivy') AS ivy;
GRANT SELECT ON s TO authenticated;
SELECT pg_temp.login(NULL);
-- The clocks go forward on 8 March 2026. 23:30 and 00:30 are two days in New York.
SELECT pg_temp.post_at((SELECT gus FROM s),'2026-03-07 23:30');
SELECT pg_temp.post_at((SELECT gus FROM s),'2026-03-08 23:30');
SELECT pg_temp.post_at((SELECT gus FROM s),'2026-03-09 00:30');
SELECT is(pg_temp.pts((SELECT gus FROM s)),18,'spring: 5 + 6 + 7 across the change');
-- And back on 1 November 2026: 01:30 happens twice, on one day.
SELECT pg_temp.post_at((SELECT hal FROM s),'2026-10-31 12:00');
INSERT INTO posts (author_id,group_id,content,created_at) SELECT s.hal,t.league,'01:30 '||x,x::timestamptz FROM s,t,unnest(ARRAY['2026-11-01 05:30+00','2026-11-01 06:30+00']) x;
SELECT pg_temp.post_at((SELECT hal FROM s),'2026-11-02 00:10');
SELECT is(pg_temp.pts((SELECT hal FROM s)),23,'autumn: 5, then 6 and a flat 5, then 7');
SELECT is((SELECT current FROM streak_stats((SELECT hal FROM s),'2026-11-02')),3,'three days');
SELECT is((SELECT current FROM streak_stats((SELECT hal FROM s),'2026-11-03')),3,'still alive the next day');
SELECT is((SELECT current FROM streak_stats((SELECT hal FROM s),'2026-11-04')),0,'gone after a missed day');
SELECT is((SELECT longest FROM streak_stats((SELECT hal FROM s),'2026-11-04')),3,'the longest stays');

-- The reset job, at both UTC hours.
UPDATE member_streaks SET current_streak=3,longest_streak=3,last_post_day='2026-11-02' WHERE user_id=(SELECT hal FROM s);
SELECT expire_streaks('2026-11-04 04:01+00');
SELECT is(pg_temp.streak((SELECT hal FROM s)),3,'winter, 04:01 UTC is 23:01 in New York: nothing happens yet');
SELECT expire_streaks('2026-11-04 05:01+00');
SELECT is(pg_temp.streak((SELECT hal FROM s)),0,'05:01 UTC is 00:01: the streak is over');
UPDATE member_streaks SET current_streak=3,longest_streak=3,last_post_day='2026-03-09' WHERE user_id=(SELECT gus FROM s);
SELECT expire_streaks('2026-03-11 03:59+00');
SELECT is(pg_temp.streak((SELECT gus FROM s)),3,'summer, 23:59 in New York: still alive');
SELECT expire_streaks('2026-03-11 04:01+00');
SELECT is(pg_temp.streak((SELECT gus FROM s)),0,'summer, 04:01 UTC: over');
SELECT results_eq($$SELECT jobname::text,schedule::text FROM cron.job WHERE jobname LIKE 'powerbase_%' AND command ~ '(expire_streaks|close_finished_weeks|run_week_one_checks)' ORDER BY 1$$,
    $$VALUES ('powerbase_close_weeks','2 4,5 * * *'),('powerbase_expire_streaks','1 4,5 * * *'),('powerbase_week_one','7 * * * *')$$,'the three jobs are scheduled');

-- Milestones and the restore.
SELECT pg_temp.post_at((SELECT ivy FROM s),(et_day(now())-n)+time '12:00') FROM generate_series(16,3,-1) n;
SELECT results_eq($$SELECT key FROM achievements WHERE user_id=(SELECT ivy FROM s) AND key LIKE 'streak%' ORDER BY key$$,ARRAY['streak_14','streak_7'],'badges for 7 and 14 days');
SELECT is(pg_temp.pts((SELECT ivy FROM s)),161,'14 days: 14 x 5 + (0+1+...+13 = 91)');
SELECT is(pg_temp.streak((SELECT ivy FROM s)),0,'two missed days broke it');
SELECT pg_temp.login((SELECT sara FROM t));
SET LOCAL ROLE authenticated;
SELECT throws_ok($$SELECT admin_restore_streak((SELECT ivy FROM s),' ')$$,'P0001','Give a reason of 3 to 200 characters','a restore needs a reason');
SELECT is(admin_restore_streak((SELECT ivy FROM s),'The app was down'),14,'restored to the value it had');
SELECT is((SELECT count(*) FROM streak_restores WHERE user_id=(SELECT ivy FROM s)),2::bigint,'two days excused');
SELECT is((SELECT admin_id FROM points_admin_log WHERE user_id=(SELECT ivy FROM s) AND action='streak_restore'),(SELECT sara FROM t),'and the log says who did it');
SELECT throws_ok($$SELECT admin_restore_streak((SELECT gus FROM s),'Too long ago')$$,'P0001','The last break is longer than 7 days','an old break stays broken');
SELECT throws_ok($$SELECT admin_restore_streak((SELECT ana FROM t),'Nothing to fix')$$,'P0001',NULL,'nothing to restore');
RESET ROLE;
INSERT INTO posts (author_id,group_id,content) SELECT s.ivy,t.league,'Back after the outage' FROM s,t;
SELECT is(pg_temp.pts((SELECT ivy FROM s)),180,'the next post pays 5 + 14');
SELECT is(pg_temp.streak((SELECT ivy FROM s)),15,'day 15');
-- Removing an old post shortens the streak: farming days by deleting later does not work.
DELETE FROM posts WHERE author_id=(SELECT ivy FROM s) AND created_at<et_midnight(et_day(now())-4) AND created_at>=et_midnight(et_day(now())-5);
SELECT is(pg_temp.streak((SELECT ivy FROM s)),3,'a day with no post left breaks the run');

-- Checklist ----------------------------------------------------------------------------------------
CREATE TEMP TABLE k AS SELECT pg_temp.member('p5_kim') AS kim, pg_temp.member('p5_lou') AS lou;
GRANT SELECT ON k TO authenticated;
INSERT INTO posts (id,author_id,group_id,content) SELECT '00000000-0000-4000-8000-0000000000d1',sara,league,'A new welcome post' FROM t;
INSERT INTO comments (post_id,author_id,content) SELECT '00000000-0000-4000-8000-0000000000d1',lou,'Hello from Lou, early bird' FROM k;
SELECT pg_temp.login((SELECT sara FROM t));
SET LOCAL ROLE authenticated;
SELECT throws_ok($$SELECT set_welcome_post((SELECT id FROM posts WHERE group_id=(SELECT room FROM t) LIMIT 1),true)$$,'P0001','Choose a post in a league','a class post cannot be the welcome post');
SELECT lives_ok($$SELECT set_welcome_post('00000000-0000-4000-8000-0000000000d1',true)$$,'an admin chooses the welcome post');
SELECT is((SELECT count(*) FROM posts WHERE is_welcome AND group_id=(SELECT league FROM t)),1::bigint,'one per league');
SELECT ok((SELECT is_pinned FROM posts WHERE id='00000000-0000-4000-8000-0000000000d1'),'and it is pinned');
SELECT ok(EXISTS(SELECT FROM checklist_progress WHERE user_id=(SELECT lou FROM k) AND step_key='welcome_post_comment'),'earlier comments count too');
RESET ROLE;
SELECT pg_temp.login((SELECT kim FROM k));
SET LOCAL ROLE authenticated;
INSERT INTO comments (post_id,author_id,content) SELECT '00000000-0000-4000-8000-0000000000d1',kim,'Hi' FROM k;
SELECT is((SELECT count(*) FROM checklist_progress),0::bigint,'a two-letter hello ticks nothing');
INSERT INTO comments (post_id,author_id,content) SELECT '00000000-0000-4000-8000-0000000000d1',kim,'Hello, I am Kim from Dallas' FROM k;
SELECT results_eq($$SELECT step_key FROM checklist_progress$$,ARRAY['welcome_post_comment'],'the welcome step');
INSERT INTO comments (post_id,author_id,content) SELECT p.id,k.kim,'One more comment on a post' FROM posts p,t,k WHERE p.author_id IN (t.ana,t.sara) AND p.group_id=t.league;
SELECT is((SELECT count(*) FROM checklist_progress WHERE step_key='three_comments'),0::bigint,'many comments on two members'' posts are not three members');
INSERT INTO comments (post_id,author_id,content) SELECT p.id,k.kim,'And a third member''s post' FROM posts p,t,k WHERE p.author_id=t.cal LIMIT 1;
SELECT is((SELECT count(*) FROM checklist_progress WHERE step_key='three_comments'),1::bigint,'the third member ticks it');
INSERT INTO posts (author_id,group_id,content) SELECT kim,room,'Hello class' FROM k,t;
SELECT is((SELECT count(*) FROM checklist_progress WHERE step_key='intro_post'),0::bigint,'a class post is not the intro post');
INSERT INTO posts (author_id,group_id,content) SELECT kim,league,'Hello league' FROM k,t;
SELECT is((SELECT count(*) FROM checklist_progress WHERE step_key='intro_post'),1::bigint,'a league post is');
SELECT mark_rules_read();
SELECT mark_rules_read();
SELECT is((SELECT count(*) FROM checklist_progress),4::bigint,'reading the rules ticks once');
SELECT is((SELECT count(*) FROM achievements WHERE key='checklist_complete'),0::bigint,'four of six is not complete');
RESET ROLE;
SELECT complete_checklist_step((SELECT kim FROM k),'basic_listing');
SELECT is((SELECT count(*) FROM achievements WHERE key='checklist_complete' AND user_id=(SELECT kim FROM k)),0::bigint,'nor is five');
SELECT complete_checklist_step((SELECT kim FROM k),'first_saved_contact');
SELECT complete_checklist_step((SELECT kim FROM k),'first_saved_contact');
SELECT is((SELECT count(*) FROM achievements WHERE key='checklist_complete' AND user_id=(SELECT kim FROM k)),1::bigint,'six is');
SELECT throws_ok($$SELECT complete_checklist_step((SELECT kim FROM k),'something_else')$$,'23514',NULL,'an unknown step is refused');
SELECT award_achievement((SELECT kim FROM k),'first_saved_contact');
SELECT award_achievement((SELECT kim FROM k),'first_saved_contact');
SELECT is((SELECT count(*) FROM achievements WHERE key='first_saved_contact' AND user_id=(SELECT kim FROM k)),1::bigint,'an achievement is earned once');

-- Reports and adjustments ---------------------------------------------------------------------------
SELECT pg_temp.login((SELECT kim FROM k));
SET LOCAL ROLE authenticated;
SELECT throws_ok($$SELECT report_points('Wrong')$$,'P0001',NULL,'a report needs a sentence');
SELECT lives_ok($$SELECT report_points('My comment from this morning is missing.')$$,'a member files a report');
SELECT report_points('A second question about my points.'), report_points('A third question about my points.');
SELECT throws_ok($$SELECT report_points('A fourth question about my points.')$$,'P0001',NULL,'at most three open reports');
SELECT is((SELECT count(*) FROM point_reports),3::bigint,'a member sees only their own');
SELECT throws_ok($$SELECT admin_answer_points_report((SELECT id FROM point_reports LIMIT 1),'All good')$$,'42501','Admin required','and cannot answer them');
SELECT throws_ok($$INSERT INTO point_reports (user_id,message) VALUES ((SELECT ana FROM t),'Filed for someone else')$$,'42501',NULL,'or file one for someone else');
RESET ROLE;
CREATE TEMP TABLE r AS SELECT id FROM point_reports WHERE user_id=(SELECT kim FROM k) AND message LIKE 'My comment%';
GRANT SELECT ON r TO authenticated;
SELECT pg_temp.login((SELECT sara FROM t));
SET LOCAL ROLE authenticated;
SELECT lives_ok($$SELECT admin_answer_points_report((SELECT id FROM r),'It was under 20 characters.')$$,'an admin answers');
SELECT throws_ok($$SELECT admin_answer_points_report((SELECT id FROM r),'Again')$$,'P0001',NULL,'once');
SELECT throws_ok($$SELECT admin_adjust_points((SELECT kim FROM k),0,'No change at all')$$,'P0001',NULL,'an adjustment is not 0');
SELECT throws_ok($$SELECT admin_adjust_points((SELECT kim FROM k),1001,'Far too many')$$,'P0001',NULL,'and at most 1,000');
SELECT throws_ok($$SELECT admin_adjust_points((SELECT kim FROM k),10,NULL)$$,'P0001',NULL,'and has a reason');
SELECT lives_ok($$SELECT admin_adjust_points((SELECT kim FROM k),-4,'Counted twice by mistake')$$,'an admin adjusts');
SELECT is((SELECT description FROM point_activities WHERE user_id=(SELECT kim FROM k) AND action_type='manual_adjustment'),'Counted twice by mistake','the reason is in the history');
SELECT is((SELECT detail FROM points_admin_log WHERE user_id=(SELECT kim FROM k)),'-4 points','and in the log');
SELECT lives_ok($$SELECT award_points((SELECT kim FROM k),'manual_adjustment',4,NULL,'Given back again')$$,'Roost''s function still works for an admin');
SELECT throws_ok($$SELECT award_points((SELECT kim FROM k),'post_created',5,NULL,'A made-up post')$$,'P0001',NULL,'for adjustments only');
SELECT is((SELECT total FROM admin_member_points((SELECT kim FROM k))),pg_temp.pts((SELECT kim FROM k)),'an admin sees a member''s total');
RESET ROLE;
SELECT is((SELECT message FROM notifications WHERE user_id=(SELECT kim FROM k) AND type='points_report'),'It was under 20 characters.','the member gets the answer');

SELECT is((SELECT count(*) FROM pg_publication_tables WHERE pubname='supabase_realtime' AND tablename IN ('point_activities','achievements','member_streaks','checklist_progress')),4::bigint,'all four tables are live');
SELECT * FROM finish();
ROLLBACK;
