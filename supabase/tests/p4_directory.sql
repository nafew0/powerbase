-- Run after a local reset (scripts/dev/db-test.sh). Everything rolls back.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT no_plan();
-- Two demo providers that P7 added are not part of these lists.
DELETE FROM auth.users WHERE email IN ('rosa@example.test','omar@example.test');

-- Record reward calls in this transaction only, whatever P5 puts in the hooks.
CREATE TEMP TABLE rewards(user_id uuid, key text);
CREATE OR REPLACE FUNCTION public.award_achievement(p_user uuid, p_key text, p_period_start date DEFAULT NULL, p_metadata jsonb DEFAULT '{}'::jsonb)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=public,pg_temp AS $$ INSERT INTO rewards VALUES(p_user,p_key) $$;
CREATE OR REPLACE FUNCTION public.complete_checklist_step(p_user uuid, p_step text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=public,pg_temp AS $$ INSERT INTO rewards VALUES(p_user,'step:'||p_step) $$;

SELECT set_config('test.'||username,id::text,true) FROM profiles;
SELECT set_config('test.'||slug,id::text,true) FROM groups WHERE kind='league';
SELECT set_config('test.video',(SELECT id::text FROM trades WHERE name='Videographer'),true);
SELECT set_config('test.builder',(SELECT id::text FROM trades WHERE name='Builder'),true);
SELECT set_config('test.crm',(SELECT id::text FROM trades WHERE name='CRM'),true);
SELECT set_config('test.miami',(SELECT id::text FROM markets WHERE name='Miami'),true);
SELECT set_config('test.boca',(SELECT id::text FROM markets WHERE name='Boca Raton'),true);
SELECT set_config('test.dallas',(SELECT id::text FROM markets WHERE name='Dallas'),true);
SELECT set_config('test.plano',(SELECT id::text FROM markets WHERE name='Plano'),true);
CREATE FUNCTION pg_temp.id(name text) RETURNS uuid LANGUAGE sql AS $$ SELECT current_setting('test.'||name)::uuid $$;
CREATE FUNCTION pg_temp.become(name text) RETURNS text LANGUAGE sql AS
    $$ SELECT set_config('request.jwt.claim.sub',CASE WHEN name='' THEN '' ELSE current_setting('test.'||name) END,true) $$;
CREATE FUNCTION pg_temp.found(q text, trade uuid DEFAULT NULL, area uuid DEFAULT NULL, league uuid DEFAULT NULL) RETURNS text LANGUAGE sql AS
    $$ SELECT string_agg(username,',' ORDER BY n) FROM (SELECT username,row_number() OVER () n FROM public.search_directory(q,trade,area,league)) x $$;
-- Maya earns her unlock in the seeded fortnight (P5). These tests start before that.
DELETE FROM point_activities WHERE user_id=pg_temp.id('maya');
DELETE FROM full_profile_unlocks WHERE user_id=pg_temp.id('maya');
-- Locked members can hold data an admin or an old Roost profile left behind.
UPDATE business_profiles SET bio='Hidden bio',social_links='{"x":"https://x.com/hidden"}' WHERE user_id=pg_temp.id('ella');
INSERT INTO business_areas VALUES(pg_temp.id('ella'),pg_temp.id('plano'),1);
INSERT INTO contact_methods(user_id,phone) VALUES(pg_temp.id('ella'),'(214) 555-0100'),(pg_temp.id('maya'),'(305) 555-0101');

-- Directory search.
SET LOCAL ROLE authenticated;
SELECT pg_temp.become('maya');
SELECT is(pg_temp.found('videographer'),'arif','trade finds Arif');
SELECT is(pg_temp.found('Miami'),'arif','area finds Arif');
SELECT is(pg_temp.found('Videographer in Miami'),'arif','trade and area together');
SELECT is(pg_temp.found('cafés'),'arif','the offer is searched');
SELECT is(pg_temp.found('khan'),'arif','the name is searched');
SELECT is(pg_temp.found('hollywood'),'arif','more areas of an open profile are searched');
SELECT is(pg_temp.found('videographer dallas'),NULL,'every word must match');
SELECT is(pg_temp.found('%'),NULL,'no wildcards');
SELECT is(pg_temp.found(NULL,pg_temp.id('video')),'arif','trade filter');
SELECT is(pg_temp.found(NULL,NULL,pg_temp.id('miami')),'arif','area filter');
SELECT is(pg_temp.found(NULL,NULL,NULL,pg_temp.id('dfwbl')),'noah,ella','league filter, verified first');
SELECT is(pg_temp.found(NULL),'arif,imani,leo,noah,sara,ella','badge holders, verified and invited, full, basic');
SELECT is((SELECT string_agg(username,',') FROM search_directory(NULL,NULL,NULL,NULL,2,2)),'leo,noah','second page');
SELECT is((SELECT max(total) FROM search_directory(NULL,NULL,NULL,NULL,1,0)),6::bigint,'the total counts every page');
SELECT is(pg_temp.found('maya'),NULL,'members who only seek are not listed');
SELECT is((SELECT invited_by FROM search_directory('leo')),'Sara Ali','invited mark names the inviter');

-- Locked fields never leave the database.
SELECT is(pg_temp.found('plano'),NULL,'a locked area cannot be searched');
SELECT is(pg_temp.found(NULL,NULL,pg_temp.id('plano')),NULL,'nor used as a filter');
SELECT is(member_business_profile(pg_temp.id('ella'))->'full','null'::jsonb,'full profile hidden');
SELECT is(member_business_profile(pg_temp.id('ella'))#>>'{contacts,phone}','(214) 555-0100','a locked provider can still be contacted');
SELECT ok(member_business_profile(pg_temp.id('ella'))::text !~ '(Hidden|hidden|Plano)','nothing locked in the reply');
SELECT is(member_business_profile(pg_temp.id('ella'))->>'headline','Daily posts and photos for coffee shops.','basic listing is open');
SELECT is((SELECT count(*) FROM business_profiles WHERE user_id<>auth.uid()),0::bigint,'no table route to profiles');
SELECT is((SELECT count(*) FROM business_areas WHERE user_id<>auth.uid()),0::bigint,'no table route to areas');
SELECT is((SELECT count(*) FROM contact_methods WHERE user_id<>auth.uid()),0::bigint,'no table route to contact methods');
SELECT is((SELECT count(*) FROM trade_badges),0::bigint,'badge history is for admins');
SELECT is((SELECT count(*) FROM member_verifications),0::bigint,'verification history is for admins');
SELECT throws_ok('SELECT * FROM member_listings','42501',NULL,'the internal view is closed');
SELECT is((SELECT count(*) FROM profiles WHERE bio IS NOT NULL OR website IS NOT NULL),0::bigint,'nothing left in the old public fields');
SELECT is(member_business_profile(pg_temp.id('arif'))#>>'{full,website}','https://example.com','a badge holder shows a website');
SELECT is(member_business_profile(pg_temp.id('arif'))#>>'{contacts,phone}','(305) 555-0134','an open provider shows contact methods');

-- Writing early fails by every route.
SELECT throws_ok($$SELECT save_full_profile('Bio','{}','{}','{}',NULL)$$,'P0001','Your full profile is still locked','no early full profile');
SELECT lives_ok($$SELECT save_contact_methods('(214) 555-0101',NULL,NULL,NULL)$$,'contact methods are part of the basic listing');
SELECT throws_ok($$UPDATE business_profiles SET bio='x' WHERE user_id=auth.uid()$$,'42501',NULL,'no direct profile update');
SELECT throws_ok($$INSERT INTO business_areas VALUES(auth.uid(),pg_temp.id('boca'),1)$$,'42501',NULL,'no direct area');
SELECT throws_ok($$INSERT INTO full_profile_unlocks(user_id) VALUES(auth.uid())$$,'42501',NULL,'no direct unlock');
SELECT throws_ok($$SELECT unlock_full_profiles(now()+interval '1 year')$$,'42501',NULL,'the job is not callable');
SELECT throws_ok($$INSERT INTO point_activities(user_id,action_type,points) VALUES(auth.uid(),'manual_adjustment',500)$$,'42501',NULL,'no direct points');
SELECT throws_ok($$SELECT award_points(auth.uid(),'manual_adjustment',500)$$,'42501',NULL,'no self-awarded points');
SELECT throws_ok($$UPDATE profiles SET approved_at=now()-interval '1 year' WHERE id=auth.uid()$$,'P0001',NULL,'no earlier approval date');
SELECT throws_ok($$UPDATE profiles SET invited_at=now() WHERE id=auth.uid()$$,'P0001',NULL,'no self-made invitation');
SELECT throws_ok($$UPDATE profiles SET role='admin' WHERE id=auth.uid()$$,'P0001',NULL,'no self-made admin');
SELECT throws_ok($$UPDATE profiles SET bio='Early bio' WHERE id=auth.uid()$$,'P0001',NULL,'the old bio field is closed');
SELECT throws_ok($$UPDATE profiles SET website='https://example.com' WHERE id=auth.uid()$$,'P0001',NULL,'the old website field is closed');
SELECT throws_ok($$UPDATE profiles SET location='Boca Raton, Plano' WHERE id=auth.uid()$$,'P0001',NULL,'the old place field is closed');
SELECT lives_ok($$UPDATE profiles SET display_name='Maya Reyes',last_seen_at=now() WHERE id=auth.uid()$$,'other profile edits still work');
SELECT throws_ok($$SELECT can_view_contacts(auth.uid(),pg_temp.id('ella'))$$,'42501',NULL,'gates are internal');

-- Listing rules.
SELECT throws_ok($$SELECT save_business_listing('offer',pg_temp.id('crm'),pg_temp.id('miami'),'x')$$,'P0001','Choose a matching trade and area','trade must fit the league');
SELECT throws_ok($$SELECT save_business_listing('offer',pg_temp.id('video'),pg_temp.id('dallas'),'x')$$,'P0001','Choose an area in one of your leagues','area must be in my leagues');
SELECT throws_ok($$SELECT save_business_listing('offer',NULL,NULL,'x')$$,'P0001','Choose a matching trade and area','offering needs a trade');
SELECT throws_ok($$SELECT save_business_listing('find',NULL,pg_temp.id('miami'),'See https://example.com')$$,'P0001','Leave links out of this line','no links in the line');
SELECT throws_ok($$SELECT save_business_listing('find',NULL,pg_temp.id('miami'),repeat('a',121))$$,'P0001','Keep this line to 120 characters','line length');
SELECT lives_ok($$SELECT save_business_listing('find',pg_temp.id('video'),pg_temp.id('miami'),' Looking for a film ')$$,'a buyer saves a listing');
SELECT is((SELECT (trade_id IS NULL)::text||headline FROM business_profiles WHERE user_id=auth.uid()),'trueLooking for a film','trimmed, and a buyer has no trade');

-- Unlocking: 7 days and 75 points, both.
RESET ROLE; SELECT pg_temp.become('');
SELECT ok(EXISTS(SELECT FROM rewards WHERE user_id=pg_temp.id('maya') AND key='step:basic_listing'),'a buyer''s listing completes the step');
SELECT is(unlock_full_profiles(),0,'nobody else is due');
INSERT INTO point_activities(user_id,action_type,points) SELECT pg_temp.id('maya'),'manual_adjustment',74-member_points(pg_temp.id('maya'));
INSERT INTO point_activities(user_id,action_type,points) VALUES(pg_temp.id('ella'),'manual_adjustment',500);
SELECT is((SELECT count(*) FROM full_profile_unlocks WHERE user_id IN (pg_temp.id('maya'),pg_temp.id('ella'))),0::bigint,'74 points, or 5 days, is not enough');
SET LOCAL ROLE authenticated; SELECT pg_temp.become('maya');
SELECT results_eq('SELECT unlocked,days_left,points_left FROM full_profile_progress()',$$VALUES (false,0,1)$$,'progress in points');
SELECT pg_temp.become('ella');
SELECT results_eq('SELECT unlocked,days_left,points_left FROM full_profile_progress()',$$VALUES (false,2,0)$$,'progress in days');
RESET ROLE; SELECT pg_temp.become('');
INSERT INTO point_activities(user_id,action_type,points) VALUES(pg_temp.id('maya'),'manual_adjustment',1);
SELECT ok(is_full_profile_open(pg_temp.id('maya')),'the 75th point unlocks at once');
SELECT is((SELECT count(*) FROM rewards WHERE user_id=pg_temp.id('maya') AND key='full_profile_unlocked'),1::bigint,'and is announced once');
INSERT INTO point_activities(user_id,action_type,points) VALUES(pg_temp.id('maya'),'manual_adjustment',-60);
SELECT ok(is_full_profile_open(pg_temp.id('maya')),'losing points does not lock again');
SELECT is(unlock_full_profiles(now()+interval '47 hours'),0,'the hourly job waits for seven full days');
SELECT is(unlock_full_profiles(now()+interval '49 hours'),1,'then opens the profile');
SELECT is(unlock_full_profiles(now()+interval '49 hours'),0,'only once');
SELECT ok(is_full_profile_open(pg_temp.id('leo')) AND is_full_profile_open(pg_temp.id('sara')),'invited members and admins skip the wait');
SELECT is((SELECT count(*) FROM cron.job WHERE jobname='powerbase-unlock-full-profiles' AND active),1::bigint,'the hourly job is scheduled');

-- Full profile rules once open.
SET LOCAL ROLE authenticated; SELECT pg_temp.become('maya');
SELECT lives_ok($$SELECT save_full_profile('  I run a café. ',ARRAY[pg_temp.id('boca'),pg_temp.id('miami')],
    ARRAY['private:users/'||auth.uid()||'/business/a.jpg'],'{"instagram":"https://www.instagram.com/maya"}',NULL)$$,'an open profile can be saved');
SELECT is(member_business_profile(auth.uid())->'full'->'areas',jsonb_build_array(jsonb_build_object('id',pg_temp.id('boca'),'name','Boca Raton')),'the main area is not repeated');
SELECT throws_ok($$SELECT save_full_profile(NULL,'{}','{}','{}','https://example.com')$$,'P0001','Website links are for badge holders','website is earned');
SELECT throws_ok($$SELECT save_full_profile('Visit www.example.com','{}','{}','{}',NULL)$$,'P0001','Leave links out of your bio','no website through the bio');
SELECT throws_ok($$SELECT save_full_profile(NULL,'{}','{}','{"instagram":"https://example.com/maya"}',NULL)$$,'23514',NULL,'no website as a social link');
SELECT throws_ok($$SELECT save_full_profile(NULL,'{}','{}','{"instagram":"http://instagram.com/maya"}',NULL)$$,'23514',NULL,'https only');
SELECT throws_ok($$SELECT save_full_profile(NULL,'{}','{}','{"x":"javascript:alert(1)"}',NULL)$$,'23514',NULL,'no script links');
SELECT throws_ok($$SELECT save_full_profile(NULL,'{}','{}','{"blog":"https://x.com/a"}',NULL)$$,'23514',NULL,'known sites only');
SELECT throws_ok($$SELECT save_full_profile(NULL,'{}',ARRAY['private:users/'||pg_temp.id('arif')||'/business/a.jpg'],'{}',NULL)$$,'23514',NULL,'own photos only');
SELECT throws_ok($$SELECT save_full_profile(NULL,'{}',ARRAY(SELECT 'private:users/'||auth.uid()||'/business/'||n||'.jpg' FROM generate_series(1,6) n),'{}',NULL)$$,'23514',NULL,'five photos at most');
SELECT throws_ok($$SELECT save_full_profile(NULL,ARRAY[pg_temp.id('plano')],'{}','{}',NULL)$$,'P0001','Choose areas in your leagues','areas in my leagues only');
SELECT throws_ok($$SELECT save_full_profile(NULL,(SELECT array_agg(id) FROM markets),'{}','{}',NULL)$$,'P0001','Choose up to 5 more areas','five more areas at most');
SELECT throws_ok($$SELECT save_full_profile(repeat('a',1501),'{}','{}','{}',NULL)$$,'23514',NULL,'bio length');
SELECT throws_ok($$SELECT save_contact_methods('call me',NULL,NULL,NULL)$$,'23514',NULL,'phone format');
SELECT throws_ok($$SELECT save_contact_methods(NULL,NULL,NULL,'https://example.com/me')$$,'23514',NULL,'Messenger links only');
SELECT lives_ok($$SELECT save_contact_methods('(305) 555-0101','maya@example.test','+13055550101','https://m.me/maya')$$,'contact methods are saved');
SELECT is(member_business_profile(auth.uid())#>>'{contacts,email}','maya@example.test','own contact methods are visible to me');
SELECT pg_temp.become('arif');
SELECT is(member_business_profile(pg_temp.id('maya'))#>>'{full,bio}','I run a café.','others read an open profile');
SELECT is(member_business_profile(pg_temp.id('maya'))->'contacts','null'::jsonb,'a buyer''s contact methods stay private');
SELECT lives_ok($$SELECT save_full_profile('Film',NULL,NULL,NULL,'https://example.com/films')$$,'a badge holder saves a website');
SELECT throws_ok($$SELECT save_full_profile('Film',NULL,NULL,NULL,'http://example.com')$$,'23514',NULL,'website is https only');

-- Photos are readable exactly when the profile shows them.
RESET ROLE; SELECT pg_temp.become('');
SET LOCAL ROLE service_role;
SELECT ok(can_view_business_photo(pg_temp.id('arif'),'users/'||pg_temp.id('maya')||'/business/a.jpg'),'a listed photo opens');
SELECT ok(NOT can_view_business_photo(pg_temp.id('arif'),'users/'||pg_temp.id('maya')||'/business/removed.jpg'),'a removed photo does not');
SELECT ok(can_view_business_photo(pg_temp.id('maya'),'users/'||pg_temp.id('maya')||'/business/new.jpg'),'own upload opens before saving');
SELECT ok(NOT can_view_business_photo(pg_temp.id('arif'),'users/'||pg_temp.id('maya')||'/messages/a.jpg'),'other folders are not photos');
SELECT throws_ok('SELECT * FROM saved_contacts','42501',NULL,'the API cannot read notes');
SELECT throws_ok('SELECT * FROM contact_methods','42501',NULL,'the API cannot read contact methods');
RESET ROLE;

-- Saved contacts and private notes.
SET LOCAL ROLE authenticated; SELECT pg_temp.become('maya');
SELECT lives_ok($$SELECT save_contact(pg_temp.id('arif'),'Ask about Thursday')$$,'Maya saves Arif');
SELECT lives_ok($$SELECT save_contact(pg_temp.id('arif'))$$,'saving again keeps the note');
SELECT is((SELECT note FROM list_saved_contacts()),'Ask about Thursday','Maya reads her note');
SELECT is((SELECT saved FROM search_directory('arif')),true,'the star is filled');
SELECT throws_ok('SELECT save_contact(auth.uid())','P0001','You cannot save yourself','not myself');
SELECT throws_ok($$SELECT save_contact(pg_temp.id('jules'))$$,'P0001','This member is not available','not a pending applicant');
SELECT throws_ok($$INSERT INTO saved_contacts(owner_id,contact_id) VALUES(pg_temp.id('arif'),auth.uid())$$,'42501',NULL,'not for someone else');
SELECT pg_temp.become('arif');
SELECT is((SELECT count(*) FROM saved_contacts),0::bigint,'the saved member cannot read the note');
SELECT is((SELECT count(*) FROM list_saved_contacts()),0::bigint,'nor list it');
SELECT pg_temp.become('sara');
SELECT is((SELECT count(*) FROM saved_contacts),0::bigint,'an admin cannot read the note');
SELECT pg_temp.become('maya');
SELECT save_contact(pg_temp.id('arif'),' ');
SELECT is((SELECT note FROM saved_contacts),NULL,'an empty note clears it');
SELECT save_contact(pg_temp.id('noah'));
SELECT remove_contact(pg_temp.id('arif'));
SELECT is((SELECT count(*) FROM saved_contacts),1::bigint,'removing removes one');
RESET ROLE; SELECT pg_temp.become('');
SELECT is((SELECT count(*) FROM rewards WHERE user_id=pg_temp.id('maya') AND key IN ('first_saved_contact','step:first_saved_contact')),2::bigint,'the first save is rewarded once');

-- Badges and verification.
SELECT is(trade_badge_holder(pg_temp.id('sflbl'),pg_temp.id('video')),pg_temp.id('arif'),'P7 finds the holder');
SELECT is(trade_badge_holder(pg_temp.id('dfwbl'),pg_temp.id('video')),NULL,'per league');
SET LOCAL ROLE authenticated; SELECT pg_temp.become('noah');
SELECT throws_ok($$SELECT set_trade_badge(pg_temp.id('dfwbl'),pg_temp.id('builder'),auth.uid())$$,'P0001','Admin required','members cannot give badges');
SELECT throws_ok($$SELECT remove_trade_badge(gen_random_uuid())$$,'P0001','Admin required','nor remove them');
SELECT throws_ok($$SELECT set_member_verified(auth.uid(),true)$$,'P0001','Admin required','nor verify');
SELECT throws_ok($$INSERT INTO trade_badges(group_id,trade_id,user_id) VALUES(pg_temp.id('dfwbl'),pg_temp.id('builder'),auth.uid())$$,'42501',NULL,'nor write the table');
SELECT pg_temp.become('sara');
SELECT throws_ok($$SELECT set_trade_badge(pg_temp.id('dfwbl'),pg_temp.id('crm'),pg_temp.id('noah'))$$,'P0001','Choose a trade in this league','trade fits the league');
SELECT throws_ok($$SELECT set_trade_badge(pg_temp.id('sflbl'),pg_temp.id('video'),pg_temp.id('noah'))$$,'P0001','Choose a member of this league who offers services','holder is in the league');
SELECT throws_ok($$SELECT set_trade_badge(pg_temp.id('sflbl'),pg_temp.id('video'),pg_temp.id('maya'))$$,'P0001','Choose a member of this league who offers services','holder offers services');
SELECT set_trade_badge(pg_temp.id('dfwbl'),pg_temp.id('builder'),pg_temp.id('noah'));
SELECT set_trade_badge(pg_temp.id('dfwbl'),pg_temp.id('builder'),pg_temp.id('ella'));
SELECT is(trade_badge_holder(pg_temp.id('dfwbl'),pg_temp.id('builder')),pg_temp.id('ella'),'a new holder replaces the old one');
SELECT results_eq($$SELECT user_id,assigned_by,removed_by,removed_at IS NOT NULL FROM trade_badges WHERE group_id=pg_temp.id('dfwbl') ORDER BY removed_at NULLS LAST$$,
    $$VALUES (pg_temp.id('noah'),pg_temp.id('sara'),pg_temp.id('sara'),true),(pg_temp.id('ella'),pg_temp.id('sara'),NULL,false)$$,'history says who and when');
SELECT remove_trade_badge((SELECT id FROM trade_badges WHERE user_id=pg_temp.id('arif')));
SELECT is(member_business_profile(pg_temp.id('arif'))#>'{full,website}','null'::jsonb,'without the badge the website is hidden');
SELECT set_member_verified(pg_temp.id('noah'),false);
SELECT is(member_business_profile(pg_temp.id('noah'))->>'verified','false','verification can be removed');
SELECT is((SELECT removed_by FROM member_verifications WHERE user_id=pg_temp.id('noah')),pg_temp.id('sara'),'with history');
RESET ROLE; SELECT pg_temp.become('');
DELETE FROM group_members WHERE group_id=pg_temp.id('mibl') AND user_id=pg_temp.id('imani');
SELECT is(trade_badge_holder(pg_temp.id('mibl'),(SELECT id FROM trades WHERE name='Contractor')),NULL,'leaving the league gives up the badge');

-- The application fills the listing.
UPDATE applications SET intent='offer',trade_id=pg_temp.id('video'),market_id=pg_temp.id('boca') WHERE user_id=pg_temp.id('jules');
SET LOCAL ROLE service_role;
SELECT lives_ok($$SELECT review_application(pg_temp.id('sara'),pg_temp.id('jules'),true,NULL)$$,'approval works');
RESET ROLE;
SELECT is((SELECT concat(intent,trade_id=pg_temp.id('video'),market_id=pg_temp.id('boca')) FROM business_profiles WHERE user_id=pg_temp.id('jules')),'offertt','approval prefills the listing');
SELECT ok(NOT is_full_profile_open(pg_temp.id('jules')),'a new member starts with the basic listing');
INSERT INTO point_activities(user_id,action_type,points) VALUES(pg_temp.id('jules'),'manual_adjustment',500);
SELECT ok(NOT is_full_profile_open(pg_temp.id('jules')),'points alone do not unlock on day one');
SET LOCAL ROLE authenticated; SELECT pg_temp.become('jules');
SELECT save_business_listing('offer',pg_temp.id('video'),pg_temp.id('miami'),'Weddings');
RESET ROLE; SELECT pg_temp.become('');
UPDATE applications SET market_id=pg_temp.id('boca') WHERE user_id=pg_temp.id('jules');
SELECT is((SELECT market_id FROM business_profiles WHERE user_id=pg_temp.id('jules')),pg_temp.id('miami'),'a saved listing is not overwritten');
INSERT INTO invites(name,email,league_ids,invited_by) VALUES('Rory','rory@example.test',ARRAY[pg_temp.id('esmg')],pg_temp.id('sara'));
SET LOCAL ROLE authenticated; SELECT pg_temp.become('rory');
SELECT is((SELECT count(*) FROM search_directory()),0::bigint,'pending applicants see no directory');
SELECT is(member_business_profile(pg_temp.id('arif')),NULL,'nor profiles');
SELECT throws_ok($$SELECT save_business_listing('find',NULL,NULL,'x')$$,'P0001','Sign in to continue','nor save a listing');
SELECT ok(claim_invite(),'Rory accepts an invitation');
SELECT is((SELECT unlocked FROM full_profile_progress()),true,'an invited member starts with the full profile');

-- Banned and deleted members.
RESET ROLE; SELECT pg_temp.become('');
SELECT set_config('test.kept',(SELECT count(*)::text FROM trade_badges),true);
UPDATE profiles SET is_banned=true WHERE id=pg_temp.id('ella');
SELECT is(trade_badge_holder(pg_temp.id('dfwbl'),pg_temp.id('builder')),NULL,'a banned holder gets no requests');
SET LOCAL ROLE authenticated; SELECT pg_temp.become('maya');
SELECT is(pg_temp.found('ella'),NULL,'banned members are not listed');
SELECT is(member_business_profile(pg_temp.id('ella')),NULL,'nor shown');
SELECT pg_temp.become('ella');
SELECT is((SELECT count(*) FROM search_directory()),0::bigint,'a banned member sees nothing');
RESET ROLE; SELECT pg_temp.become('');
SELECT lives_ok($$DELETE FROM auth.users WHERE id=pg_temp.id('ella')$$,'an account with a badge can be deleted');
SET LOCAL ROLE anon;
SELECT throws_ok('SELECT * FROM search_directory()','42501',NULL,'visitors have no directory');
RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
