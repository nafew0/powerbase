-- P5: a scripted week with totals worked out by hand, the weekly close, badges,
-- ties, the change of the clocks, and the week-one check.
-- Run against a freshly seeded database after create-local-admin.sh. Rolls back.
--
-- The week: Monday 3 March to Sunday 9 March 2025, New York time. The clocks go
-- forward that Sunday, so the week ends at 04:00 UTC and lasts 167 hours.
-- "c" is a counted comment (3), "F" the first comment bonus (5).
--
--        Mon          Tue        Wed      Thu    Fri      Sat   Sun     total
-- Ana    5            5+1, 3c+F  5+2      5+3    5+4      5+5   5+6      70
--          posts 5+6+7+8+9+10+11 = 56, comments 9 + 5 = 14
-- Bob    4 posts =15  5+1        -        5      -        -     -        61
--        12c: 10 =30+F   posts 15+6+5 = 26, comments 30 + 5 = 35
-- Gus    12c: 10 =30+F  6c =18   -        -      -        -     -        53
-- Cal    -            -          11c: 10  5c     -        -     -        50   reached on Thursday
--                                =30+F    =15
-- Dee    5            5+1        5+2      -      9c =27+F -     -        50   reached on Friday
-- Fay    10c =30+F    -          -        -      -        5c=15 -        50   reached on Saturday
-- Eve    2c =6+F      -          -        -      -        -     -        11
-- Zed    one comment of 5 characters                                       0
-- Max    a moderator with 7 posts and 40 more points: earns, never ranked
-- Hal    1c =3+F, then an adjustment of -8                                 0
--
-- Ranks: Ana 1 gold; Bob 2, Gus 3, Cal 4, Dee 5 silver; Fay 6 bronze (50 points,
-- below the top five); Eve 7 no badge. Zed and Hal have no row.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT no_plan();

CREATE FUNCTION pg_temp.member(p_handle text, p_approved timestamptz) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE uid uuid := gen_random_uuid();
BEGIN
    INSERT INTO auth.users (id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
    VALUES (uid,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',p_handle||'@p5w.example.test',now(),'{}',
        jsonb_build_object('username','w_'||p_handle,'display_name',initcap(p_handle)),now(),now());
    UPDATE profiles SET member_status='approved', approved_at=p_approved WHERE id=uid;
    INSERT INTO group_members (user_id,group_id) SELECT uid,id FROM groups WHERE slug='esmg';
    RETURN uid;
END $$;
CREATE TEMP TABLE m AS SELECT h, pg_temp.member(h,et_midnight('2025-03-03')) AS id
    FROM unnest(ARRAY['ana','bob','gus','cal','dee','fay','eve','zed','max','hal','inv']) h;
GRANT SELECT ON m TO authenticated;
CREATE FUNCTION pg_temp.u(p text) RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT id FROM m WHERE h=p $$;
UPDATE profiles SET role='moderator' WHERE id=pg_temp.u('max');
UPDATE profiles SET invited_at=approved_at WHERE id=pg_temp.u('inv');
CREATE TEMP TABLE host AS WITH p AS (INSERT INTO posts (author_id,group_id,content,created_at)
    SELECT pg_temp.u('max'),id,'Everyone comments here',et_midnight('2025-03-03')+interval '1 minute' FROM groups WHERE slug='esmg' RETURNING id) SELECT id FROM p;
CREATE FUNCTION pg_temp.posts(p text, p_local timestamp, n integer DEFAULT 1) RETURNS void LANGUAGE sql AS $$
    INSERT INTO posts (author_id,group_id,content,created_at)
    SELECT pg_temp.u(p),g.id,'A scripted post',(p_local AT TIME ZONE 'America/New_York')+make_interval(mins=>i) FROM groups g,generate_series(0,n-1) i WHERE g.slug='esmg' ORDER BY i $$;
CREATE FUNCTION pg_temp.comments(p text, p_local timestamp, n integer DEFAULT 1) RETURNS void LANGUAGE sql AS $$
    INSERT INTO comments (post_id,author_id,content,created_at)
    SELECT host.id,pg_temp.u(p),'A scripted comment, number '||i,(p_local AT TIME ZONE 'America/New_York')+make_interval(mins=>i) FROM host,generate_series(0,n-1) i ORDER BY i $$;

-- Sunday 23:59:59, one second before the week: counts for the week before.
INSERT INTO point_activities (user_id,action_type,points,description,created_at)
VALUES (pg_temp.u('bob'),'manual_adjustment',2,'Test','2025-03-03 04:59:59+00');
SELECT pg_temp.comments('max','2025-03-03 10:00');  -- a comment on his own post: nothing

SELECT pg_temp.posts('ana',d::date+time '09:00') FROM generate_series('2025-03-03'::date,'2025-03-08'::date,interval '1 day') d;
SELECT pg_temp.posts('ana','2025-03-09 23:59:00');
SELECT pg_temp.comments('ana','2025-03-04 10:00',3);
SELECT pg_temp.posts('bob','2025-03-03 00:00:00',4);
SELECT pg_temp.posts('bob','2025-03-04 12:00');
SELECT pg_temp.posts('bob','2025-03-06 12:00');
SELECT pg_temp.comments('bob','2025-03-03 13:00',12);
SELECT pg_temp.comments('gus','2025-03-03 13:00',12);
SELECT pg_temp.comments('gus','2025-03-04 13:00',6);
SELECT pg_temp.comments('cal','2025-03-05 13:00',11);
SELECT pg_temp.comments('cal','2025-03-06 13:00',5);
SELECT pg_temp.posts('dee','2025-03-03 08:00');
SELECT pg_temp.posts('dee','2025-03-04 08:00');
SELECT pg_temp.posts('dee','2025-03-05 08:00');
SELECT pg_temp.comments('dee','2025-03-07 08:00',9);
SELECT pg_temp.comments('fay','2025-03-03 15:00',10);
SELECT pg_temp.comments('fay','2025-03-08 15:00',5);
SELECT pg_temp.comments('eve','2025-03-03 15:00',2);
INSERT INTO comments (post_id,author_id,content,created_at) SELECT host.id,pg_temp.u('zed'),'Hello',et_midnight('2025-03-04') FROM host;
SELECT pg_temp.comments('hal','2025-03-03 15:00');
INSERT INTO point_activities (user_id,action_type,points,description,created_at) VALUES
    (pg_temp.u('hal'),'manual_adjustment',-8,'Test',et_midnight('2025-03-05')),(pg_temp.u('max'),'manual_adjustment',40,'Test',et_midnight('2025-03-05'));
SELECT pg_temp.posts('max',d::date+time '09:00') FROM generate_series('2025-03-04'::date,'2025-03-09'::date,interval '1 day') d;
-- Monday 00:00:00 in New York is the next week.
INSERT INTO posts (author_id,group_id,content,created_at) SELECT pg_temp.u('bob'),id,'New week','2025-03-10 04:00:00+00' FROM groups WHERE slug='esmg';

-- Points and streaks against the table above ----------------------------------------------
CREATE FUNCTION pg_temp.week(p text) RETURNS integer LANGUAGE sql AS $$
    SELECT COALESCE(sum(points),0)::int FROM point_activities WHERE user_id=pg_temp.u(p) AND et_week(created_at)='2025-03-03' $$;
SELECT is(pg_temp.week('ana'),70,'Ana: 70');
SELECT is(pg_temp.week('bob'),61,'Bob: 61, with Monday''s fourth post and two comments over the caps');
SELECT is(pg_temp.week('gus'),53,'Gus: 53');
SELECT is(pg_temp.week('cal'),50,'Cal: 50');
SELECT is(pg_temp.week('dee'),50,'Dee: 50');
SELECT is(pg_temp.week('fay'),50,'Fay: 50');
SELECT is(pg_temp.week('eve'),11,'Eve: 11');
SELECT is(pg_temp.week('zed'),0,'Zed: 0');
SELECT is(pg_temp.week('hal'),0,'Hal: 0 after the adjustment');
SELECT is(pg_temp.week('max'),96,'Max: 56 for seven posts and 40 more');
SELECT is((SELECT array_agg(points ORDER BY created_at) FROM point_activities WHERE user_id=pg_temp.u('ana') AND action_type='streak_bonus'),ARRAY[1,2,3,4,5,6],'Ana''s bonuses climb by one a day');
SELECT is((SELECT current FROM streak_stats(pg_temp.u('ana'),'2025-03-09')),7,'Ana ends the week on 7');
SELECT is((SELECT current FROM streak_stats(pg_temp.u('bob'),'2025-03-06')),1,'Bob started again on Thursday');
SELECT is((SELECT longest FROM streak_stats(pg_temp.u('bob'),'2025-03-09')),2,'his longest is 2');
SELECT is((SELECT current FROM streak_stats(pg_temp.u('dee'),'2025-03-06')),3,'Dee has 3 until Thursday ends');
SELECT is((SELECT current FROM streak_stats(pg_temp.u('dee'),'2025-03-07')),0,'and 0 on Friday');
SELECT results_eq($$SELECT h FROM m JOIN achievements a ON a.user_id=m.id AND a.key='streak_7' ORDER BY h$$,ARRAY['ana','max'],'streak_7 for the two who posted all week');
SELECT results_eq($$SELECT h FROM m JOIN achievements a ON a.user_id=m.id AND a.key='week_one_target' ORDER BY h$$,
    ARRAY['ana','bob','cal','dee','fay','gus','max'],'week_one_target at 50 in the first seven days');

-- Closing the week ---------------------------------------------------------------------------
SELECT is(close_week('2025-03-03','2025-03-10 03:59:59+00'),false,'Sunday 23:59:59: not over');
SELECT throws_ok($$SELECT close_week('2025-03-04','2025-04-01')$$,'P0001','A week starts on a Monday','only whole weeks');
SELECT is(close_finished_weeks('2025-03-10 04:02+00'),2,'the job at 04:02 UTC (summer time) closes it, and the week before that nobody had closed');
SELECT is(close_finished_weeks('2025-03-10 05:02+00'),0,'the job an hour later finds nothing to do');
SELECT is(close_week('2025-03-03','2025-03-17'),false,'closing twice does nothing');
SELECT results_eq($$SELECT s.rank,m.h,s.points,s.badge FROM weekly_standings s JOIN m ON m.id=s.user_id WHERE s.week_start='2025-03-03' ORDER BY s.rank$$,
    $$VALUES (1,'ana',70,'gold'),(2,'bob',61,'silver'),(3,'gus',53,'silver'),(4,'cal',50,'silver'),(5,'dee',50,'silver'),(6,'fay',50,'bronze'),(7,'eve',11,NULL)$$,
    'ranks and badges; of three with 50 points, the first to get there is ahead');
SELECT results_eq($$SELECT m.h,a.key,(a.metadata->>'rank')::int,(a.metadata->>'points')::int FROM achievements a JOIN m ON m.id=a.user_id WHERE a.period_start='2025-03-03' ORDER BY 3$$,
    $$VALUES ('ana','weekly_gold',1,70),('bob','weekly_silver',2,61),('gus','weekly_silver',3,53),('cal','weekly_silver',4,50),('dee','weekly_silver',5,50),('fay','weekly_bronze',6,50)$$,
    'six achievements, once each, with rank and points');

-- After the close: what happens later stays out of it.
SELECT is(reverse_content_points((SELECT id FROM posts WHERE author_id=pg_temp.u('ana') ORDER BY created_at LIMIT 1),'Removed later'),5,'a post of that week is removed later');
SELECT is(pg_temp.week('ana'),70,'the reversal counts now, not then');
SELECT is((SELECT et_week(created_at) FROM point_activities WHERE user_id=pg_temp.u('ana') AND action_type='points_reversed'),et_week(now()),'in the week it was written');
SELECT is((SELECT points FROM weekly_standings WHERE week_start='2025-03-03' AND user_id=pg_temp.u('ana')),70,'the closed week is unchanged');

-- What members see --------------------------------------------------------------------------------
UPDATE profiles SET is_banned=true WHERE id=pg_temp.u('gus');
SELECT set_config('request.jwt.claim.sub',pg_temp.u('eve')::text,true);
SET LOCAL ROLE authenticated;
SELECT results_eq($$SELECT rank,display_name,points,badge,is_me FROM weekly_results('2025-03-03')$$,
    $$VALUES (1,'Ana',70,'gold',false),(2,'Bob',61,'silver',false),(3,'Gus',53,'silver',false),(4,'Cal',50,'silver',false),(5,'Dee',50,'silver',false),(7,'Eve',11,NULL,true)$$,
    'the top five and your own place');
SELECT is((SELECT count(*) FROM weekly_results(et_week(now()))),0::bigint,'no results for a week that is still running');
SELECT is((SELECT max(week) FROM weekly_results()),(SELECT max(week_start) FROM closed_weeks),'without a date: the latest closed week');
SELECT is((SELECT count(*) FROM weekly_standings),1::bigint,'the full standings are not listed');
SELECT throws_ok($$INSERT INTO weekly_standings VALUES ('2025-03-03',auth.uid(),999,8,'gold')$$,'42501',NULL,'or written');
SELECT is((SELECT count(*) FROM leaderboard_all_time WHERE user_id=pg_temp.u('max')),0::bigint,'a moderator is not on the board');
SELECT is((SELECT count(*) FROM leaderboard_all_time WHERE user_id=pg_temp.u('gus')),0::bigint,'nor a banned member');
SELECT is((SELECT count(*) FROM leaderboard_all_time WHERE user_id IN (pg_temp.u('zed'),pg_temp.u('hal'))),0::bigint,'nor anyone at 0');
SELECT is((SELECT points FROM leaderboard_all_time WHERE user_id=pg_temp.u('eve')),11,'others see the total');
SELECT ok((SELECT count(*)=max(rank) AND count(DISTINCT rank)=count(*) FROM leaderboard_all_time),'every rank once, no gaps');
SELECT is((SELECT count(*) FROM leaderboard_weekly WHERE user_id=pg_temp.u('ana')),0::bigint,'a week below zero has no row');
SELECT ok((SELECT bool_and(week_start=et_week(now()) AND points>0) FROM leaderboard_weekly),'the weekly board is this week, above 0');
SELECT is((SELECT points FROM get_user_rank(pg_temp.u('eve'))),11,'Roost''s rank call agrees');
SELECT is((SELECT r.rank::int FROM get_user_rank(pg_temp.u('eve')) r),(SELECT b.rank FROM leaderboard_all_time b WHERE b.user_id=pg_temp.u('eve')),'on the rank too');
SELECT is((SELECT count(*) FROM get_leaderboard_for_period(NULL,'2000-01-01') WHERE user_id=pg_temp.u('max')),0::bigint,'and leaves moderators out');
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','',true);
UPDATE profiles SET is_banned=false WHERE id=pg_temp.u('gus');

-- The autumn change: Sunday 2 November 2025 has 25 hours; the week ends at 05:00 UTC.
SELECT pg_temp.comments('cal','2025-10-27 00:00:00');
INSERT INTO comments (post_id,author_id,content,created_at) SELECT host.id,pg_temp.u('cal'),'The last second of the week','2025-11-03 04:59:59+00' FROM host;
INSERT INTO comments (post_id,author_id,content,created_at) SELECT host.id,pg_temp.u('cal'),'The first second of the next','2025-11-03 05:00:00+00' FROM host;
SELECT is(close_week('2025-10-27','2025-11-03 04:02+00'),false,'winter: at 04:02 UTC it is 23:02 on Sunday');
SELECT is(close_week('2025-10-27','2025-11-03 05:02+00'),true,'at 05:02 UTC it is 00:02 on Monday');
SELECT is((SELECT points FROM weekly_standings WHERE week_start='2025-10-27'),6,'two comments in, the third is next week');
SELECT is((SELECT key FROM achievements WHERE period_start='2025-10-27'),'weekly_gold','the only one on the board is #1');

-- Week one --------------------------------------------------------------------------------------------
-- Eve writes 5 more comments in week two; Zed stays at 0.
SELECT pg_temp.comments('eve','2025-03-12 12:00',5);
SELECT is(run_week_one_checks('2025-03-10 03:00+00'),0,'an hour before day 7: nothing');
SELECT is(run_week_one_checks('2025-03-10 05:07+00'),9,'day 7: everyone but the moderator and the invited member');
SELECT is(run_week_one_checks('2025-03-10 06:07+00'),0,'once each');
SELECT results_eq($$SELECT m.h,c.points,c.outcome,c.needs_review FROM week_one_checks c JOIN m ON m.id=c.user_id WHERE h IN ('ana','eve','zed') ORDER BY h$$,
    $$VALUES ('ana',70,'target',false),('eve',11,'warning',false),('zed',0,'none',true)$$,'target, warning, and 0 on the review list');
SELECT is((SELECT count(*) FROM week_one_checks WHERE user_id IN (pg_temp.u('inv'),pg_temp.u('max'))),0::bigint,'invited members and moderators are exempt');
SELECT is((SELECT message FROM notifications WHERE user_id=pg_temp.u('zed') AND type='week_one'),
    'The goal is 50. Two ways to move up: introduce yourself in a post and comment on the welcome post.','the notice names the next two steps');
SELECT is((SELECT title FROM notifications WHERE user_id=pg_temp.u('eve') AND type='week_one'),'11 points in your first week','and the exact number');
SELECT is(run_week_one_checks('2025-03-17 05:07+00'),3,'day 14: only those with 25 or fewer (Eve, Zed, Hal)');
SELECT results_eq($$SELECT m.h,c.points,c.outcome,c.needs_review FROM week_one_checks c JOIN m ON m.id=c.user_id WHERE check_day=14 AND h<>'hal' ORDER BY h$$,
    $$VALUES ('eve',26,'almost',false),('zed',0,'none',true)$$,'Eve recovered with 26, Zed is still on the list');
SELECT ok((SELECT member_status='approved' AND NOT is_banned FROM profiles WHERE id=pg_temp.u('zed')),'nobody is removed automatically');
-- The edges of the bands.
CREATE TEMP TABLE e AS SELECT n, pg_temp.member('edge'||n,'2025-05-01 12:00+00') AS id FROM unnest(ARRAY[1,25,26,49,50]) n;
INSERT INTO point_activities (user_id,action_type,points,description,created_at) SELECT id,'manual_adjustment',n,'Edge','2025-05-03 12:00+00' FROM e;
SELECT run_week_one_checks('2025-05-08 12:00+00');
SELECT results_eq($$SELECT e.n,c.outcome FROM week_one_checks c JOIN e ON e.id=c.user_id ORDER BY 1$$,
    $$VALUES (1,'warning'),(25,'warning'),(26,'almost'),(49,'almost'),(50,'target')$$,'1, 25, 26, 49 and 50 fall on the right side');
SELECT run_week_one_checks('2025-05-15 12:00+00');
SELECT is((SELECT count(*) FROM week_one_checks c JOIN e ON e.id=c.user_id WHERE check_day=14 AND needs_review),2::bigint,'25 or fewer after two weeks goes to the list');

-- Decisions
SELECT set_config('request.jwt.claim.sub',pg_temp.u('eve')::text,true);
SET LOCAL ROLE authenticated;
SELECT is((SELECT count(*) FROM week_one_checks),2::bigint,'a member sees only their own checks');
SELECT throws_ok($$SELECT admin_week_one_action(pg_temp.u('zed'),'removed','Because I say so')$$,'42501','Admin required','and decides nothing');
RESET ROLE;
SELECT set_config('request.jwt.claim.sub',(SELECT id::text FROM profiles WHERE username='sara'),true);
SET LOCAL ROLE authenticated;
SELECT throws_ok($$SELECT admin_week_one_action(pg_temp.u('zed'),'kept','')$$,'P0001',NULL,'a decision has a note');
SELECT throws_ok($$SELECT admin_week_one_action(pg_temp.u('zed'),'vanish','What is this')$$,'23514',NULL,'and is one of three');
SELECT throws_ok($$SELECT admin_week_one_action(pg_temp.u('max'),'kept','Not on the list')$$,'P0001',NULL,'only for checked members');
SELECT lives_ok($$SELECT admin_week_one_action(pg_temp.u('zed'),'contacted','Can we help you get started?')$$,'an admin writes to the member');
SELECT is((SELECT count(*) FROM week_one_checks WHERE user_id=pg_temp.u('zed') AND needs_review),0::bigint,'which clears the list');
SELECT lives_ok($$SELECT admin_week_one_action(pg_temp.u('zed'),'removed','No reply after two weeks')$$,'or removes them');
SELECT is((SELECT count(*) FROM week_one_actions WHERE user_id=pg_temp.u('zed') AND admin_id=auth.uid()),2::bigint,'both decisions are recorded with the admin');
RESET ROLE;
SELECT is((SELECT message FROM notifications WHERE user_id=pg_temp.u('zed') AND title='A note about your first weeks'),'Can we help you get started?','the note reached the member');
SELECT is((SELECT reason FROM private.ban_reasons WHERE user_id=pg_temp.u('zed')),'No reply after two weeks','removal closes the account, with the reason');
SELECT * FROM finish();
ROLLBACK;
