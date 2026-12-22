-- P6: rewards that wait, the member's numbers, the boards and the live ping.
-- Run against a freshly seeded database after create-local-admin.sh. Rolls back.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT no_plan();

CREATE FUNCTION pg_temp.member(p_handle text, p_approved timestamptz DEFAULT now() - interval '60 days') RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE uid uuid := gen_random_uuid();
BEGIN
    INSERT INTO auth.users (id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
    VALUES (uid,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',p_handle||'@p6.example.test',now(),'{}',
        jsonb_build_object('username',p_handle,'display_name',initcap(p_handle)),now(),now());
    IF p_approved IS NOT NULL THEN UPDATE profiles SET member_status='approved', approved_at=p_approved WHERE id=uid; END IF;
    INSERT INTO group_members (user_id,group_id) SELECT uid,id FROM groups WHERE slug='esmg';
    RETURN uid;
END $$;
CREATE TEMP TABLE t AS SELECT
    pg_temp.member('p6_ana') AS ana, pg_temp.member('p6_bob') AS bob, pg_temp.member('p6_cal') AS cal,
    pg_temp.member('p6_new', now() - interval '2 days') AS new, pg_temp.member('p6_out', NULL) AS outsider,
    (SELECT id FROM profiles WHERE username='sara') AS sara,
    (SELECT id FROM groups WHERE slug='esmg') AS league, (SELECT id FROM groups WHERE slug='mibl') AS other_league,
    (SELECT id FROM groups WHERE slug='sales-basics') AS room,
    gen_random_uuid() AS host, gen_random_uuid() AS p1, gen_random_uuid() AS p2;
GRANT SELECT ON t TO authenticated, anon;
CREATE FUNCTION pg_temp.login(p_user uuid) RETURNS void LANGUAGE sql AS $$ SELECT set_config('request.jwt.claim.sub',COALESCE(p_user::text,''),true) $$;
CREATE FUNCTION pg_temp.waiting(p_user uuid) RETURNS text LANGUAGE sql SECURITY DEFINER AS $$
    SELECT string_agg(kind||':'||key||CASE WHEN points>0 THEN '+'||points ELSE '' END, ' ' ORDER BY kind, key) FROM public.reward_inbox WHERE user_id=p_user $$;
CREATE FUNCTION pg_temp.post_at(p_user uuid, p_at timestamptz) RETURNS uuid LANGUAGE sql AS $$
    INSERT INTO public.posts (author_id,group_id,content,created_at) SELECT p_user,league,'A post on a past day',p_at FROM t RETURNING id $$;
DELETE FROM reward_inbox WHERE user_id IN (SELECT ana FROM t UNION SELECT bob FROM t UNION SELECT cal FROM t UNION SELECT new FROM t);

-- What goes in ------------------------------------------------------------------------
INSERT INTO posts (id,author_id,group_id,content) SELECT host,bob,league,'The post everyone answers' FROM t;
SELECT pg_temp.post_at((SELECT ana FROM t), et_midnight(et_day(now())-1) + interval '9 hours');
SELECT is(pg_temp.waiting((SELECT ana FROM t)),'achievement:first_post points:post_created+5 step:intro_post','a post on a past day queues no streak');
DELETE FROM reward_inbox WHERE user_id=(SELECT ana FROM t);
INSERT INTO posts (id,author_id,group_id,content) SELECT p1,ana,league,'Today' FROM t;
SELECT is(pg_temp.waiting((SELECT ana FROM t)),'points:post_created+5 points:streak_bonus+1 streak:streak','a post today queues points, bonus and streak');
SELECT is((SELECT details->>'day' FROM reward_inbox WHERE kind='streak' AND user_id=(SELECT ana FROM t)),'2','with the day of the streak');
DELETE FROM posts WHERE id=(SELECT p1 FROM t);
SELECT is(pg_temp.waiting((SELECT ana FROM t)),NULL,'a post deleted before it played takes its rewards with it');
INSERT INTO posts (id,author_id,group_id,content) SELECT p2,ana,league,'Today again' FROM t;
SELECT is(pg_temp.waiting((SELECT ana FROM t)),'points:post_created+5 points:streak_bonus+1 streak:streak','and the next post may play them');
INSERT INTO point_activities (user_id,action_type,points,description) SELECT ana,'manual_adjustment',20,'Helped out' FROM t;
SELECT is((SELECT count(*) FROM reward_inbox WHERE user_id=(SELECT ana FROM t)),3::bigint,'an adjustment is not a reward moment');
UPDATE reward_inbox SET created_at=now()-interval '2 days' WHERE user_id=(SELECT ana FROM t);
INSERT INTO comments (post_id,author_id,content) SELECT host,ana,'A comment of more than twenty characters.' FROM t;
SELECT is(pg_temp.waiting((SELECT ana FROM t)),'achievement:first_comment points:comment_created+3 points:first_comment_bonus+5','coins and flames older than a day make room');

-- Taking them once -----------------------------------------------------------------------
SELECT pg_temp.login((SELECT ana FROM t)); SET LOCAL ROLE authenticated;
SELECT is((SELECT count(*) FROM reward_inbox),3::bigint,'a member sees what waits for them');
SELECT throws_ok($$DELETE FROM reward_inbox$$,'42501',NULL,'but cannot delete it');
SELECT throws_ok($$INSERT INTO reward_inbox (user_id,kind,key) SELECT ana,'milestone','Mine' FROM t$$,'42501',NULL,'or add to it');
SELECT throws_ok($$SELECT * FROM reward_state$$,'42501',NULL,'the once-only marks are not readable');
SELECT throws_ok($$SELECT queue_milestone((SELECT ana FROM t),'Mine')$$,'42501',NULL,'and members cannot queue milestones');
SELECT is((my_game()->>'waiting')::integer,8,'the waiting coins are counted');
SELECT is((my_game()->>'total')::integer,39,'the total already includes them');
CREATE TEMP TABLE first_claim AS SELECT claim_rewards() AS j;
SELECT is((SELECT jsonb_array_length(j->'rewards') FROM first_claim),3,'the first claim takes all three');
SELECT is((SELECT j->>'waiting' FROM first_claim),'0','nothing is left waiting');
SELECT is((SELECT j->>'total' FROM first_claim),'39','the numbers come along');
SELECT is(jsonb_array_length(claim_rewards()->'rewards'),0,'the second claim gets nothing');
RESET ROLE;
SELECT queue_milestone((SELECT ana FROM t),'A provider is interested','Arif can help');
SELECT is(pg_temp.waiting((SELECT ana FROM t)),'milestone:A provider is interested','server code can queue a milestone');
SELECT pg_temp.login((SELECT bob FROM t)); SET LOCAL ROLE authenticated;
SELECT is((SELECT count(*) FROM reward_inbox WHERE user_id=(SELECT ana FROM t)),0::bigint,'nobody sees another member''s rewards');
SELECT claim_rewards();
RESET ROLE;
SELECT is(pg_temp.waiting((SELECT ana FROM t)),'milestone:A provider is interested','and a claim takes only your own');
SELECT pg_temp.login((SELECT outsider FROM t)); SET LOCAL ROLE authenticated;
SELECT throws_ok($$SELECT claim_rewards()$$,'42501',NULL,'an applicant cannot claim');
SELECT is(my_game(),NULL,'or read the game');
SELECT is((SELECT count(*) FROM game_board('all')),0::bigint,'or the board');
RESET ROLE;
SELECT pg_temp.login(NULL); SET LOCAL ROLE anon;
SELECT throws_ok($$SELECT my_game()$$,'42501',NULL,'a visitor reads nothing');
SELECT throws_ok($$SELECT * FROM game_board()$$,'42501',NULL,'not the board either');
RESET ROLE;

-- Streak once a day ---------------------------------------------------------------------------
DELETE FROM reward_inbox WHERE user_id=(SELECT ana FROM t);
SELECT pg_temp.login((SELECT sara FROM t));
UPDATE member_streaks SET current_streak=5,longest_streak=5 WHERE user_id=(SELECT ana FROM t);
SELECT is(pg_temp.waiting((SELECT ana FROM t)),NULL,'a restored streak on the same day plays nothing');
SELECT is((SELECT current_streak FROM member_streaks WHERE user_id=(SELECT ana FROM t)),5,'(it did change)');

-- The member's numbers -------------------------------------------------------------------------
SELECT pg_temp.login((SELECT new FROM t)); SET LOCAL ROLE authenticated;
SELECT is(my_game()->'week_one'->>'day','3','two days after approval is day 3');
SELECT is(my_game()->'week_one'->>'points','0','of week one');
SELECT is(my_game()->>'rank',NULL,'no points, no rank');
SELECT is(my_game()->'streak','{"current":0,"longest":0,"posted_today":false}'::jsonb,'no streak yet');
SELECT isnt(my_game()->>'welcome_post',NULL,'the welcome post to answer is named');
SELECT is(my_game()->>'commented_members','0','and how many members they have answered');
RESET ROLE;
SELECT pg_temp.login((SELECT cal FROM t)); SET LOCAL ROLE authenticated;
SELECT is(my_game()->'week_one','null'::jsonb,'week one is over after seven days');
SELECT is(my_game()->>'week_ends_at',(SELECT to_jsonb(et_midnight(et_week(now())+7))#>>'{}'),'the week ends on Monday at midnight in New York');
RESET ROLE;
SELECT pg_temp.login((SELECT sara FROM t)); SET LOCAL ROLE authenticated;
SELECT is(my_game()->>'competes','false','the team does not compete');
SELECT is(my_game()->>'rank',NULL,'and has no rank');
RESET ROLE;
INSERT INTO member_streaks (user_id,current_streak,longest_streak,last_post_day) SELECT cal,4,6,et_day(now())-2 FROM t;
SELECT pg_temp.login((SELECT cal FROM t)); SET LOCAL ROLE authenticated;
SELECT is(my_game()->'streak'->>'current','0','a streak that missed yesterday reads 0, also before the nightly job');
RESET ROLE;
INSERT INTO streak_restores (user_id,day) SELECT cal,et_day(now())-1 FROM t;
SELECT pg_temp.login((SELECT cal FROM t)); SET LOCAL ROLE authenticated;
SELECT is(my_game()->'streak'->>'current','4','unless an admin excused the day');

-- The ceremony ------------------------------------------------------------------------------------
SELECT is(my_game()->>'ceremony',(SELECT max(week_start)::text FROM closed_weeks),'the latest closed week waits');
SELECT is(claim_ceremony('2020-01-06'),false,'a week that never closed cannot be claimed');
SELECT is(claim_ceremony((SELECT max(week_start) FROM closed_weeks)),true,'the first screen gets it');
SELECT is(claim_ceremony((SELECT max(week_start) FROM closed_weeks)),false,'the second does not');
SELECT is(claim_ceremony((SELECT min(week_start) FROM closed_weeks)),false,'an older week does not come back');
SELECT is(my_game()->>'ceremony',NULL,'nothing waits any more');
RESET ROLE;

UPDATE profiles SET approved_at=(SELECT et_midnight(max(week_start)+7) FROM closed_weeks) WHERE id=(SELECT new FROM t);
SELECT pg_temp.login((SELECT new FROM t)); SET LOCAL ROLE authenticated;
SELECT is(my_game()->>'ceremony',NULL,'no results for a member who joined after the week closed');
RESET ROLE;

-- The boards ------------------------------------------------------------------------------------------
SELECT pg_temp.login((SELECT ana FROM t)); SET LOCAL ROLE authenticated;
SELECT results_eq($$SELECT user_id,points,rank FROM game_board('week')$$,$$SELECT user_id,points,rank FROM leaderboard_weekly ORDER BY rank$$,'this week matches the contract view');
SELECT results_eq($$SELECT user_id,points,rank FROM game_board('all')$$,$$SELECT user_id,points,rank FROM leaderboard_all_time ORDER BY rank$$,'so does all time');
SELECT is((SELECT count(*) FROM game_board('month')),0::bigint,'no other period');
SELECT is((SELECT count(*) FROM game_board('all',NULL,1) WHERE is_me OR rank=1),(SELECT count(*) FROM game_board('all',NULL,1)),'a short board has the top and your own row');
SELECT ok(EXISTS (SELECT FROM game_board('all',NULL,1) WHERE is_me AND user_id=(SELECT ana FROM t)),'your row comes along below the limit');
SELECT is((SELECT count(*) FROM game_board('all',(SELECT room FROM t))),0::bigint,'a classroom has no board');
SELECT is((SELECT points FROM game_board('all',(SELECT league FROM t)) WHERE is_me),19,'a league board counts only points from that league');
SELECT is((SELECT count(badge) FROM game_board('all',(SELECT league FROM t))),0::bigint,'and shows no badges');
SELECT is((SELECT count(*) FROM game_board('all',(SELECT other_league FROM t)) WHERE is_me),0::bigint,'no points there, no row there');
RESET ROLE;
UPDATE groups SET is_private=true WHERE id=(SELECT other_league FROM t);
SELECT pg_temp.login((SELECT ana FROM t)); SET LOCAL ROLE authenticated;
SELECT is((SELECT count(*) FROM game_board('all',(SELECT other_league FROM t))),0::bigint,'the board of a private league is closed to others');
RESET ROLE;
SELECT is((SELECT previous_rank FROM game_board('all') WHERE user_id=(SELECT bob FROM t)),NULL,'new on the board today: no earlier place');
-- All of today's points together: Cal passes everyone, and the arrows say from where.
CREATE TEMP TABLE morning AS SELECT a.user_id, row_number() OVER (ORDER BY sum(points) DESC, max(a.created_at), a.user_id) AS rank
    FROM point_activities a JOIN profiles p ON p.id=a.user_id AND p.member_status='approved' AND COALESCE(p.role::text,'user')='user'
    WHERE a.created_at < et_midnight(et_day(now())) GROUP BY a.user_id HAVING sum(points)>0;
SELECT is_empty($$SELECT b.user_id FROM game_board('all') b LEFT JOIN morning m USING (user_id) WHERE b.previous_rank IS DISTINCT FROM m.rank$$,'the earlier place is the one from midnight in New York');

-- The ping ----------------------------------------------------------------------------------------------
SELECT is((SELECT count(*) FROM realtime.messages WHERE topic='leaderboard' AND inserted_at>=now()::timestamp),1::bigint,'one ping for the whole transaction');
SELECT is((SELECT payload - 'id' FROM realtime.messages WHERE topic='leaderboard' ORDER BY inserted_at DESC LIMIT 1),'{}'::jsonb,'and it says nothing');
SELECT ok((SELECT private FROM realtime.messages WHERE topic='leaderboard' ORDER BY inserted_at DESC LIMIT 1),'it is private');
SELECT set_config('realtime.topic','leaderboard',true);
SELECT pg_temp.login((SELECT ana FROM t)); SET LOCAL ROLE authenticated;
SELECT ok((SELECT count(*) FROM realtime.messages WHERE topic='leaderboard')>0,'a member may listen');
SELECT throws_ok($$INSERT INTO realtime.messages (topic,extension,event,payload,private) VALUES ('leaderboard','broadcast','changed','{}',true)$$,'42501',NULL,'but not send');
RESET ROLE;
SELECT pg_temp.login((SELECT outsider FROM t)); SET LOCAL ROLE authenticated;
SELECT is((SELECT count(*) FROM realtime.messages WHERE topic='leaderboard'),0::bigint,'an applicant hears nothing');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
