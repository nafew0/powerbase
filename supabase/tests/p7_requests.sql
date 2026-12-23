-- Run after a local reset (scripts/dev/db-test.sh). Everything rolls back.
-- The clock is moved by shifting a request's own times, never by changing code.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT no_plan();

SELECT set_config('test.'||username,id::text,true) FROM profiles;
SELECT set_config('test.'||slug,id::text,true) FROM groups WHERE kind='league';
SELECT set_config('test.video',(SELECT id::text FROM trades WHERE name='Videographer'),true);
SELECT set_config('test.builder',(SELECT id::text FROM trades WHERE name='Builder'),true);
SELECT set_config('test.creator',(SELECT id::text FROM trades WHERE name='Content Creator'),true);
SELECT set_config('test.crm',(SELECT id::text FROM trades WHERE name='CRM'),true);
SELECT set_config('test.other',(SELECT id::text FROM trades WHERE name='Other'),true);
SELECT set_config('test.'||lower(replace(name,' ','')),id::text,true) FROM markets WHERE name IN ('Miami','Boca Raton','Hollywood','Dallas','Plano');
CREATE FUNCTION pg_temp.id(name text) RETURNS uuid LANGUAGE sql AS $$ SELECT current_setting('test.'||name)::uuid $$;
CREATE FUNCTION pg_temp.become(name text) RETURNS text LANGUAGE sql AS
    $$ SELECT set_config('request.jwt.claim.sub',CASE WHEN name='' THEN '' ELSE current_setting('test.'||name) END,true) $$;
-- Send as the current member and remember the request under a name.
CREATE FUNCTION pg_temp.send(label text, league text, trade text, market text, holder text DEFAULT NULL,
    need text DEFAULT 'A short film for my café opening.') RETURNS uuid LANGUAGE sql AS $$
    SELECT set_config('test.'||label,public.send_request(pg_temp.id(league),pg_temp.id(trade),pg_temp.id(market),need,
        CASE WHEN holder IS NOT NULL THEN pg_temp.id(holder) END)::text,true)::uuid $$;
CREATE FUNCTION pg_temp.listed(label text) RETURNS boolean LANGUAGE sql AS
    $$ SELECT EXISTS (SELECT FROM public.requests_for_me() x WHERE x->>'id'=current_setting('test.'||label)) $$;
-- Listed under "For me" and reachable by link must always agree.
CREATE FUNCTION pg_temp.sees(who text, label text) RETURNS text LANGUAGE sql AS $$
    SELECT pg_temp.become(who);
    SELECT CASE WHEN pg_temp.listed(label) AND public.get_request(pg_temp.id(label)) IS NOT NULL THEN 'yes'
        WHEN NOT pg_temp.listed(label) AND public.get_request(pg_temp.id(label)) IS NULL THEN 'no' ELSE 'mixed' END $$;
CREATE FUNCTION pg_temp.told(who text, kind text) RETURNS bigint LANGUAGE sql SECURITY DEFINER AS
    $$ SELECT count(*) FROM public.notifications WHERE user_id=current_setting('test.'||who)::uuid AND type::text=kind $$;
CREATE FUNCTION pg_temp.pass(label text, span interval) RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
    UPDATE public.service_requests SET created_at=created_at-span,opens_at=opens_at-span,closes_at=closes_at-span,
        first_interest_at=first_interest_at-span WHERE id=current_setting('test.'||label)::uuid $$;

-- The demo data tells the story; the rules below start from an empty table.
SELECT is((SELECT string_agg(status||':'||coalesce(close_reason,''),',' ORDER BY created_at DESC) FROM service_requests),'open:,open:,open:,closed:connected','demo requests');
SELECT is((SELECT count(*) FROM cron.job WHERE jobname='powerbase-requests' AND active),1::bigint,'the job is scheduled');
DELETE FROM service_requests; DELETE FROM notifications;
INSERT INTO contact_methods(user_id,phone,email,whatsapp,messenger) VALUES(pg_temp.id('maya'),'(305) 555-0186','maya@example.test','+13055550186','https://m.me/mayareyes');

-- Sending.
SET LOCAL ROLE authenticated; SELECT pg_temp.become('maya');
SELECT is(preview_request(pg_temp.id('sflbl'),pg_temp.id('video'),pg_temp.id('miami'))#>>'{holder,display_name}','Arif Khan','the buyer sees who gets it first');
SELECT is(preview_request(pg_temp.id('sflbl'),pg_temp.id('video'),pg_temp.id('miami'))->>'providers','2','and how many it reaches later');
SELECT is(preview_request(pg_temp.id('sflbl'),pg_temp.id('creator'),pg_temp.id('miami')),'{"holder":null,"providers":0}'::jsonb,'no holder');
SELECT throws_ok($$SELECT pg_temp.send('x','dfwbl','builder','dallas')$$,'P0001','Choose one of your leagues','not a league I am not in');
SELECT throws_ok($$SELECT pg_temp.send('x','sflbl','crm','miami')$$,'P0001','Choose a trade in this league','the trade fits the league');
SELECT throws_ok($$SELECT pg_temp.send('x','esmg','video','miami')$$,'P0001','Choose a trade in this league','in ESMG too');
SELECT throws_ok($$SELECT pg_temp.send('x','sflbl','video','dallas')$$,'P0001','Choose an area in this league','the area fits the league');
SELECT throws_ok($$SELECT preview_request(pg_temp.id('dfwbl'),pg_temp.id('builder'),pg_temp.id('dallas'))$$,'P0001','Choose one of your leagues','the preview checks the same');
SELECT throws_ok($$SELECT send_request((SELECT id FROM groups WHERE slug='sales-basics'),pg_temp.id('other'),pg_temp.id('miami'),'A short film please',NULL)$$,'P0001','Choose one of your leagues','a classroom is not a league');
SELECT throws_ok($$SELECT pg_temp.send('x','sflbl','video','miami','arif','  Film  ')$$,'P0001','Say what you need in a few words','too short');
SELECT throws_ok($$SELECT pg_temp.send('x','sflbl','video','miami','arif',repeat('film ',201))$$,'P0001','Keep it to 1000 characters','too long');
SELECT throws_ok($$SELECT pg_temp.send('x','sflbl','video','miami')$$,'P0001','Who gets this first has just changed. Check it and send again','the holder shown is the holder used');
SELECT throws_ok(format($$SELECT pg_temp.send('x','sflbl','video','miami','arif',%L)$$,'A film for my café. '||bit),'P0001',
    'Leave out phone numbers, emails and links. You choose who to contact','no '||bit)
FROM unnest(ARRAY['Call (305) 555-0186','305.555.0186','3055550186','305 – 555 – 0186','+1 305 555 0186','+44 20 7946 0958','maya@example.test','https://example.com','www.example.com','m.me/maya','wa.me/13055550186']) bit;
RESET ROLE;
SELECT ok(NOT has_contact_details(ok_text),'allowed: '||ok_text) FROM unnest(ARRAY['Budget $10,000 - $20,000','Open on 2026-12-31 at 10:00','Suite 1200, 3 floors, 1500 sq ft','Two films by 12/31/2026, 90 seconds each']) ok_text;
SELECT throws_ok($$INSERT INTO service_requests(buyer_id,group_id,trade_id,market_id,details) VALUES(pg_temp.id('maya'),pg_temp.id('sflbl'),pg_temp.id('video'),pg_temp.id('miami'),'Call 305 555 0186 please')$$,'23514',NULL,'the table refuses them too');
SET LOCAL ROLE authenticated; SELECT pg_temp.become('maya');
SELECT lives_ok($$SELECT pg_temp.send('film','sflbl','video','miami','arif')$$,'Maya sends a request');
SELECT is(get_request(pg_temp.id('film'))->>'role','buyer','and can open it');
SELECT is(get_request(pg_temp.id('film'))#>>'{holder,display_name}','Arif Khan','with the holder''s name');
SELECT is((get_request(pg_temp.id('film'))->>'opens_at')::timestamptz,now()+interval '24 hours','for 24 hours');
SELECT is((get_request(pg_temp.id('film'))->>'closes_at')::timestamptz,now()+interval '14 days','open for 14 days');
SELECT is((SELECT count(*) FROM posts WHERE content LIKE '%film for my café opening%'),0::bigint,'nothing goes to the feed');

-- The first 24 hours: Arif only, by every route.
SELECT is(pg_temp.sees('arif','film'),'yes','the badge holder sees it');
SELECT is(get_request(pg_temp.id('film'))->>'with_holder','true','with the countdown');
SELECT is(pg_temp.sees('rosa','film'),'no','another videographer in Miami does not');
SELECT is(pg_temp.sees('noah','film'),'no','nor a member of another league');
SELECT is(pg_temp.sees('sara','film'),'no','nor an admin outside /admin/requests');
SELECT is(pg_temp.sees('jules','film'),'no','nor a pending applicant');
SELECT pg_temp.become('maya');
SELECT ok(NOT pg_temp.listed('film'),'the buyer''s own request is not in For me');
SELECT pg_temp.become('rosa');
SELECT throws_ok($$SELECT express_interest(pg_temp.id('film'),'I can help')$$,'P0001','This request is not available','Rosa cannot answer early');
SELECT throws_ok($$SELECT express_interest(gen_random_uuid(),'I can help')$$,'P0001','This request is not available','and learns nothing: a wrong id says the same');
SELECT is((SELECT count(*) FROM service_requests)+(SELECT count(*) FROM request_interests)+(SELECT count(*) FROM request_recommendations)+(SELECT count(*) FROM request_followups),0::bigint,'no table shows anything');
SELECT is(pg_temp.told('rosa','request_open')+pg_temp.told('rosa','request_routed'),0::bigint,'and no notice went out');
SELECT is(pg_temp.told('arif','request_routed'),1::bigint,'only the holder was told');
SELECT is((SELECT count(*) FROM search_posts('film for my café') x WHERE x::text LIKE '%A short film for my café%'),0::bigint,'search does not find it');
SELECT throws_ok('SELECT admin_requests()','P0001','Admin required','the admin list is for admins');
SELECT throws_ok(format('SELECT %s',call),'42501',NULL,'internal: '||split_part(call,'(',1)) FROM unnest(ARRAY[
    'request_base(gen_random_uuid())','request_for_buyer(auth.uid(),gen_random_uuid())','request_for_provider(auth.uid(),gen_random_uuid())',
    'request_label(gen_random_uuid())','can_see_request(auth.uid(),gen_random_uuid())','can_answer_request(auth.uid(),gen_random_uuid())',
    'request_member_card(auth.uid(),auth.uid())','request_providers(auth.uid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid())',
    'first_holder(auth.uid(),gen_random_uuid(),gen_random_uuid())','release_requests()','run_request_jobs(now()+interval ''1 year'')','announce_request(gen_random_uuid())',
    'notify_request(auth.uid(),''request_open'',gen_random_uuid(),''x'',''x'')','open_follow_up(gen_random_uuid())']) call;
RESET ROLE; SELECT pg_temp.become('');
SET LOCAL ROLE anon;
SELECT throws_ok('SELECT * FROM service_requests','42501',NULL,'visitors cannot read the table');
SELECT throws_ok('SELECT get_request(gen_random_uuid())','42501',NULL,'nor call the functions');
RESET ROLE;
SELECT is((SELECT count(*) FROM pg_publication_tables WHERE tablename IN ('service_requests','request_interests','request_recommendations','request_followups')),0::bigint,'nothing is broadcast');

-- Nobody writes a table directly, not even the buyer or an admin.
SET LOCAL ROLE authenticated;
SELECT pg_temp.become(who),throws_ok(call,'42501',NULL,who||' cannot '||left(call,40)) FROM unnest(ARRAY['maya','arif','sara']) who, unnest(ARRAY[
    $$INSERT INTO service_requests(buyer_id,group_id,trade_id,market_id,details) VALUES(auth.uid(),pg_temp.id('sflbl'),pg_temp.id('video'),pg_temp.id('miami'),'A short film please')$$,
    $$UPDATE service_requests SET opens_at=now(),closes_at=now()+interval '1 year'$$,'DELETE FROM service_requests',
    $$INSERT INTO request_interests(request_id,provider_id,note) VALUES(pg_temp.id('film'),auth.uid(),'x')$$,
    $$INSERT INTO request_recommendations(request_id,member_id) VALUES(pg_temp.id('film'),auth.uid())$$,
    $$INSERT INTO request_followups(request_id,day) VALUES(pg_temp.id('film'),3)$$]) call;

-- Arif answers.
SELECT pg_temp.become('arif');
SELECT throws_ok($$SELECT express_interest(pg_temp.id('film'),'  ')$$,'P0001','Add a short note','a note is needed');
SELECT throws_ok($$SELECT express_interest(pg_temp.id('film'),repeat('a',301))$$,'P0001','Keep the note to 300 characters','a short one');
SELECT lives_ok($$SELECT express_interest(pg_temp.id('film'),' I film cafés before opening. ')$$,'Arif is interested');
SELECT is(get_request(pg_temp.id('film'))#>>'{my_interest,note}','I film cafés before opening.','his note is kept');
SELECT is(pg_temp.told('maya','request_interest'),1::bigint,'Maya is told');
SELECT lives_ok($$SELECT express_interest(pg_temp.id('film'),'I film cafés before opening time.')$$,'he can change the note');
SELECT is(pg_temp.told('maya','request_interest'),1::bigint,'without a second notice');

-- What each side learns about the other.
SELECT is(get_request(pg_temp.id('film'))->'buyer','{"display_name":"Maya Reyes","avatar_url":null}'::jsonb,'a provider sees the buyer''s name and photo, nothing more');
SELECT ok(reply !~* '(0186|example\.test|mayareyes)' AND position(current_setting('test.maya') IN reply)=0 AND reply !~ '"(username|user_id|buyer_id|contacts)"',
    'no contact detail, id or username in '||route)
FROM (VALUES ('the request',get_request(pg_temp.id('film'))::text),('For me',(SELECT string_agg(x::text,'') FROM requests_for_me() x)),
    ('the notices',(SELECT string_agg(concat_ws(' ',title,message,link),'') FROM notifications WHERE type::text LIKE 'request%'))) AS seen(route,reply);
SELECT is(member_business_profile(pg_temp.id('maya'))->'contacts','null'::jsonb,'her profile keeps them private');
SELECT is((SELECT count(*) FROM contact_methods WHERE user_id<>auth.uid()),0::bigint,'and so does the table');
SELECT ok(NOT get_request(pg_temp.id('film')) ?| ARRAY['interested','recommendation','follow_up','connected','close_reason','holder'],'a provider sees no other providers and no answers');
SELECT pg_temp.become('maya');
SELECT is(get_request(pg_temp.id('film'))#>>'{interested,0,display_name}','Arif Khan','the buyer sees the provider''s card');
SELECT is(get_request(pg_temp.id('film'))#>>'{interested,0,contacts,phone}','(305) 555-0134','and how to reach him');
SELECT is(get_request(pg_temp.id('film'))#>>'{interested,0,note}','I film cafés before opening time.','and the note');
SELECT throws_ok($$SELECT express_interest(pg_temp.id('film'),'Me')$$,'P0001','This request is not available','a buyer cannot answer their own request');

-- Withdrawing.
SELECT pg_temp.become('arif');
SELECT lives_ok($$SELECT withdraw_interest(pg_temp.id('film'))$$,'Arif withdraws');
SELECT throws_ok($$SELECT withdraw_interest(pg_temp.id('film'))$$,'P0001','This request is not available','once');
SELECT pg_temp.become('maya');
SELECT is(get_request(pg_temp.id('film'))->'interested','[]'::jsonb,'and is gone for the buyer');
SELECT pg_temp.become('arif');
SELECT lives_ok($$SELECT express_interest(pg_temp.id('film'),'I can do it after all.')$$,'he can come back');
SELECT is(pg_temp.told('maya','request_interest'),1::bigint,'still one notice');

-- The hand-off. One second before is still Arif's; at 24 hours it opens, without the job.
RESET ROLE; SELECT pg_temp.pass('film',interval '23 hours 59 minutes 59 seconds'); SET LOCAL ROLE authenticated;
SELECT is(pg_temp.sees('rosa','film'),'no','one second early: nothing');
RESET ROLE; SELECT pg_temp.become('');
SELECT is(run_request_jobs(),0,'and the job tells nobody');
SELECT pg_temp.pass('film',interval '1 second'); SET LOCAL ROLE authenticated;
SELECT is(pg_temp.sees('rosa','film'),'yes','at 24 hours Rosa sees it, before the job has run');
SELECT is(get_request(pg_temp.id('film'))->>'with_holder','false','it is open');
SELECT ok(get_request(pg_temp.id('film'))::text !~ '(Arif|after all)','she does not learn who else answered');
SELECT is(pg_temp.sees('arif','film'),'yes','Arif keeps it');
SELECT is(pg_temp.sees('noah','film')||pg_temp.sees('sara','film')||pg_temp.sees('imani','film')||pg_temp.sees('jules','film'),'nononono','everyone else still sees nothing');
RESET ROLE; SELECT pg_temp.become('');
SELECT is(run_request_jobs(),1,'the job announces it');
SELECT is(run_request_jobs(),0,'once');
SELECT is(pg_temp.told('rosa','request_open')||'/'||pg_temp.told('arif','request_open'),'1/0','Rosa is told, Arif already knew');
SET LOCAL ROLE authenticated; SELECT pg_temp.become('rosa');
SELECT throws_ok($$SELECT express_interest(pg_temp.id('film'),'See https://example.com')$$,'P0001','Leave links out of the note','links are for badge holders');
SELECT lives_ok($$SELECT express_interest(pg_temp.id('film'),'I film restaurants. Free this week.')$$,'Rosa answers');
SELECT pg_temp.become('maya');
SELECT is(jsonb_array_length(get_request(pg_temp.id('film'))->'interested'),2,'the buyer compares two');

-- Trade, area and full profile decide who it opens to.
RESET ROLE; UPDATE business_profiles SET market_id=pg_temp.id('bocaraton') WHERE user_id=pg_temp.id('rosa'); SET LOCAL ROLE authenticated;
SELECT pg_temp.become('maya'); SELECT pg_temp.send('second','sflbl','video','miami','arif');
RESET ROLE; SELECT pg_temp.pass('second',interval '25 hours'); SET LOCAL ROLE authenticated;
SELECT is(pg_temp.sees('rosa','second'),'no','not another area');
SELECT is(pg_temp.sees('rosa','film'),'yes','but she keeps the one she answered');
RESET ROLE; INSERT INTO business_areas VALUES(pg_temp.id('rosa'),pg_temp.id('miami'),1); SET LOCAL ROLE authenticated;
SELECT is(pg_temp.sees('rosa','second'),'no','more areas do not count while the full profile is locked');
RESET ROLE; INSERT INTO full_profile_unlocks(user_id) VALUES(pg_temp.id('rosa')); SET LOCAL ROLE authenticated;
SELECT is(pg_temp.sees('rosa','second'),'yes','and count once it is open');
RESET ROLE; UPDATE business_profiles SET trade_id=pg_temp.id('creator') WHERE user_id=pg_temp.id('rosa'); SET LOCAL ROLE authenticated;
SELECT is(pg_temp.sees('rosa','second'),'no','not another trade');
RESET ROLE; UPDATE business_profiles SET trade_id=NULL,intent='find' WHERE user_id=pg_temp.id('rosa');
UPDATE business_profiles SET trade_id=pg_temp.id('video'),intent='offer',market_id=pg_temp.id('miami') WHERE user_id=pg_temp.id('rosa');
SELECT pg_temp.become(''); UPDATE profiles SET is_banned=true WHERE id=pg_temp.id('rosa'); SET LOCAL ROLE authenticated;
SELECT is(pg_temp.sees('rosa','second')||pg_temp.sees('rosa','film'),'nono','a banned provider sees nothing');
SELECT pg_temp.become('maya');
SELECT is(jsonb_array_length(get_request(pg_temp.id('film'))->'interested'),1,'and is not shown to the buyer');
RESET ROLE; SELECT pg_temp.become(''); UPDATE profiles SET is_banned=false WHERE id=pg_temp.id('rosa');
DELETE FROM group_members WHERE user_id=pg_temp.id('rosa') AND group_id=pg_temp.id('sflbl'); SET LOCAL ROLE authenticated;
SELECT is(pg_temp.sees('rosa','second'),'no','a member who left the league does not');
RESET ROLE; INSERT INTO group_members(group_id,user_id) VALUES(pg_temp.id('sflbl'),pg_temp.id('rosa'));
SELECT pg_temp.become(''); UPDATE profiles SET is_banned=true WHERE id=pg_temp.id('maya'); SET LOCAL ROLE authenticated;
SELECT is(pg_temp.sees('rosa','second')||pg_temp.sees('arif','film'),'nono','a banned buyer''s requests disappear');
RESET ROLE; SELECT pg_temp.become(''); UPDATE profiles SET is_banned=false WHERE id=pg_temp.id('maya'); SET LOCAL ROLE authenticated;

-- Three open requests at most.
SELECT pg_temp.become('maya');
SELECT lives_ok($$SELECT pg_temp.send('third','sflbl','other','miami')$$,'a third request; "Other" works like any trade');
SELECT throws_ok($$SELECT pg_temp.send('x','sflbl','video','miami','arif')$$,'P0001','You have 3 open requests. Close one to send another','not a fourth');
RESET ROLE; SELECT pg_temp.pass('third',interval '14 days'); SET LOCAL ROLE authenticated;
SELECT is(get_request(pg_temp.id('third'))->>'status','closed','14 days close it, before the job has run');
SELECT lives_ok($$SELECT pg_temp.send('fourth','sflbl','creator','miami')$$,'which frees a place');
SELECT lives_ok($$SELECT close_request(pg_temp.id('fourth'),'not_needed')$$,'closing frees one too');
SELECT throws_ok($$SELECT close_request(pg_temp.id('fourth'),'not_needed')$$,'P0001','This request is already closed','once');
SELECT close_request(pg_temp.id('second'),'no_match');
SELECT is(pg_temp.sees('rosa','second'),'no','a closed request is gone for those who did not answer');
RESET ROLE; DELETE FROM service_requests WHERE id<>pg_temp.id('film'); DELETE FROM notifications;

-- No holder: open at once, one notice, and a second request updates it.
SET LOCAL ROLE authenticated; SELECT pg_temp.become('ella');
SELECT pg_temp.send('shop','dfwbl','builder','dallas');
SELECT is(get_request(pg_temp.id('shop'))->>'with_holder','false','no holder: no waiting');
SELECT is(pg_temp.sees('noah','shop'),'yes','Noah builds in Dallas, one of his more areas');
SELECT is(pg_temp.told('noah','request_open'),1::bigint,'and is told at once');
SELECT pg_temp.become('ella'); SELECT pg_temp.send('shop2','dfwbl','builder','dallas');
SELECT is(pg_temp.told('noah','request_open'),1::bigint,'an unread notice is updated, not repeated');
SELECT pg_temp.become('noah');
SELECT is((SELECT title||' '||link FROM notifications WHERE type='request_open'),'New requests are open to you /requests?tab=for-me','and leads to the list');

-- The buyer holds the badge: open to everyone else at once.
SELECT pg_temp.become('arif');
SELECT is(preview_request(pg_temp.id('sflbl'),pg_temp.id('video'),pg_temp.id('miami')),'{"holder":null,"providers":1}'::jsonb,'a holder''s own request does not go to them');
SELECT pg_temp.send('own','sflbl','video','miami');
SELECT is(pg_temp.sees('rosa','own'),'yes','it opens at once');

-- The badge is removed, moves, or its holder is banned or leaves.
SELECT pg_temp.become('maya'); SELECT pg_temp.send('b1','sflbl','video','hollywood','arif');
SELECT pg_temp.become('sara'); SELECT remove_trade_badge((SELECT id FROM trade_badges WHERE user_id=pg_temp.id('arif') AND removed_at IS NULL));
SELECT pg_temp.become('maya');
SELECT is(get_request(pg_temp.id('b1'))->>'with_holder','false','badge removed: open to everyone at once');
SELECT is(pg_temp.sees('arif','b1'),'yes','Arif still films in Hollywood, so he keeps it as one of them');
SELECT pg_temp.become('maya'); SELECT close_request(pg_temp.id('b1'),'not_needed');
SELECT pg_temp.become('sara'); SELECT set_trade_badge(pg_temp.id('sflbl'),pg_temp.id('video'),pg_temp.id('arif'));
SELECT pg_temp.become('maya'); SELECT pg_temp.send('b2','sflbl','video','bocaraton','arif');
SELECT is(pg_temp.sees('arif','b2'),'yes','a holder is first for the whole league, also outside their areas');
SELECT pg_temp.become('sara'); SELECT set_trade_badge(pg_temp.id('sflbl'),pg_temp.id('video'),pg_temp.id('rosa'));
SELECT is(pg_temp.sees('rosa','b2'),'yes','badge moved: the new holder sees it');
SELECT is(get_request(pg_temp.id('b2'))->>'with_holder','false','without a new 24 hours');
SELECT is(pg_temp.sees('arif','b2'),'no','the old holder loses it outside their areas');
SELECT pg_temp.become('maya'); SELECT close_request(pg_temp.id('b2'),'not_needed'); SELECT pg_temp.send('b3','sflbl','video','miami','rosa');
SELECT is(pg_temp.sees('arif','b3'),'no','with Rosa now');
RESET ROLE; SELECT pg_temp.become(''); UPDATE profiles SET is_banned=true,ban_expires_at=now()+interval '1 hour' WHERE id=pg_temp.id('rosa'); SET LOCAL ROLE authenticated;
SELECT is(pg_temp.sees('arif','b3'),'yes','holder banned: open to everyone at once');
RESET ROLE; SELECT pg_temp.become(''); UPDATE profiles SET is_banned=false,ban_expires_at=NULL WHERE id=pg_temp.id('rosa'); SET LOCAL ROLE authenticated;
SELECT is(pg_temp.sees('arif','b3'),'yes','and it stays open when the ban ends');
SELECT pg_temp.become('maya'); SELECT close_request(pg_temp.id('b3'),'not_needed'); SELECT pg_temp.send('b4','sflbl','video','miami','rosa');
RESET ROLE; DELETE FROM auth.users WHERE id=pg_temp.id('rosa'); SET LOCAL ROLE authenticated;
SELECT is(pg_temp.sees('arif','b4'),'yes','holder deletes their account: open to everyone');
SELECT pg_temp.become('sara'); SELECT set_trade_badge(pg_temp.id('sflbl'),pg_temp.id('video'),pg_temp.id('arif'));
RESET ROLE; DELETE FROM service_requests WHERE id<>pg_temp.id('film'); DELETE FROM notifications; SELECT pg_temp.become('');

-- Recommendations.
SET LOCAL ROLE authenticated; SELECT pg_temp.become('arif');
SELECT throws_ok($$SELECT recommend_member(pg_temp.id('film'),auth.uid())$$,'P0001','Admin required','members cannot recommend');
SELECT pg_temp.become('sara');
SELECT throws_ok($$SELECT recommend_member(pg_temp.id('film'),pg_temp.id('maya'))$$,'P0001','Choose a member who offers services','not the buyer');
SELECT throws_ok($$SELECT recommend_member(pg_temp.id('film'),pg_temp.id('ben'))$$,'P0001','Choose a member who offers services','not someone who only looks');
SELECT lives_ok($$SELECT recommend_member(pg_temp.id('film'),pg_temp.id('noah'))$$,'an admin recommends Noah');
SELECT recommend_member(pg_temp.id('film'),pg_temp.id('noah'));
SELECT is(pg_temp.told('maya','request_recommendation')||'/'||pg_temp.told('noah','request_recommendation'),'1/0','the buyer is told once, the member is not');
SELECT is(pg_temp.sees('noah','film'),'no','a recommendation does not show the request to them');
SELECT pg_temp.become('maya');
SELECT is(get_request(pg_temp.id('film'))#>>'{recommendation,display_name}'||' by '||(get_request(pg_temp.id('film'))#>>'{recommendation,recommended_by}'),'Noah Hill by Sara Ali','shown with the admin''s name');
SELECT is(get_request(pg_temp.id('film'))#>>'{recommendation,contacts,phone}','(817) 555-0162','and how to reach them');
SELECT pg_temp.become('sara');
SELECT recommend_member(pg_temp.id('film'),pg_temp.id('leo'));
SELECT is((SELECT count(*) FROM request_recommendations),1::bigint,'one per request');
SELECT recommend_member(pg_temp.id('film'),NULL);
SELECT is((SELECT count(*) FROM request_recommendations),0::bigint,'and it can be taken back');

-- The admin list.
SELECT is(admin_requests()->>'total','1','admins see every request');
SELECT is(admin_requests()#>>'{rows,0,buyer,username}','maya','with the buyer');
SELECT ok(admin_requests()::text !~ '(0186|maya@|mayareyes)','but not the buyer''s contact details');
SELECT is((SELECT string_agg(admin_requests(s)->>'total',',' ORDER BY s) FROM unnest(ARRAY['closed','holder','open','waiting']) s),'0,0,1,0','filters by status');
SELECT is(admin_requests(NULL,pg_temp.id('dfwbl'))->>'total','0','by league');
SELECT is(admin_requests(NULL,NULL,pg_temp.id('video'))->>'total','1','by trade');

-- Follow-ups on day 3 and day 7, closing on day 14.
RESET ROLE; SELECT pg_temp.become('');
SELECT is(run_request_jobs((SELECT created_at+interval '3 days' FROM service_requests WHERE id=pg_temp.id('film'))-interval '1 second'),0,'not before day 3');
SET LOCAL ROLE authenticated; SELECT pg_temp.become('maya');
SELECT throws_ok($$SELECT answer_follow_up(pg_temp.id('film'),'no')$$,'P0001','There is no question to answer right now','no answer before the question');
RESET ROLE; SELECT pg_temp.become('');
SELECT is(run_request_jobs((SELECT created_at+interval '3 days' FROM service_requests WHERE id=pg_temp.id('film'))),1,'day 3 asks');
SELECT is(run_request_jobs((SELECT created_at+interval '4 days' FROM service_requests WHERE id=pg_temp.id('film'))),0,'once');
SELECT is(pg_temp.told('maya','request_follow_up'),1::bigint,'the buyer is told');
SET LOCAL ROLE authenticated; SELECT pg_temp.become('arif');
SELECT throws_ok($$SELECT answer_follow_up(pg_temp.id('film'),'yes',auth.uid())$$,'P0001','This request is not available','a provider cannot answer for the buyer');
SELECT throws_ok($$SELECT close_request(pg_temp.id('film'),'connected',auth.uid())$$,'P0001','This request is not available','nor close it');
SELECT pg_temp.become('maya');
SELECT is(get_request(pg_temp.id('film'))->>'follow_up','3','the question shows on the request');
SELECT throws_ok($$SELECT answer_follow_up(pg_temp.id('film'),'maybe')$$,'P0001','Choose an answer','three answers');
SELECT lives_ok($$SELECT answer_follow_up(pg_temp.id('film'),'looking')$$,'still looking');
SELECT is(get_request(pg_temp.id('film'))->>'follow_up',NULL,'answered');
RESET ROLE; SELECT pg_temp.become('');
SELECT is(run_request_jobs((SELECT created_at+interval '7 days' FROM service_requests WHERE id=pg_temp.id('film'))),1,'day 7 asks again');
SET LOCAL ROLE authenticated; SELECT pg_temp.become('maya');
SELECT throws_ok($$SELECT answer_follow_up(pg_temp.id('film'),'yes',pg_temp.id('imani'))$$,'P0001','Choose someone who answered this request','with someone who answered');
SELECT lives_ok($$SELECT answer_follow_up(pg_temp.id('film'),'yes',pg_temp.id('arif'))$$,'yes, with Arif');
SELECT is(get_request(pg_temp.id('film'))->>'connected_with','Arif Khan','the connection is confirmed');
SELECT lives_ok($$SELECT close_request(pg_temp.id('film'),'connected')$$,'and Maya closes it');
RESET ROLE; SELECT pg_temp.become('');
SELECT is((SELECT status||' '||close_reason||' '||(connected_with=pg_temp.id('arif'))||' '||(connected_at IS NOT NULL)||' '||(first_interest_at<=created_at+interval '48 hours')
    FROM service_requests WHERE id=pg_temp.id('film')),'closed connected true true true','the columns the metrics use');
SELECT is((SELECT string_agg(day||answer,',' ORDER BY day) FROM request_followups WHERE request_id=pg_temp.id('film')),'3looking,7yes','both answers are stored');
SET LOCAL ROLE authenticated;
SELECT is(pg_temp.sees('arif','film'),'yes','Arif keeps the request he answered');
SELECT is(get_request(pg_temp.id('film'))->>'can_answer','false','but cannot change it');
SELECT throws_ok($$SELECT express_interest(pg_temp.id('film'),'x')$$,'P0001','This request is not available','no answer after closing');
SELECT throws_ok($$SELECT withdraw_interest(pg_temp.id('film'))$$,'P0001','This request is not available','no withdrawal after closing');
SELECT pg_temp.become('sara');
SELECT throws_ok($$SELECT recommend_member(pg_temp.id('film'),pg_temp.id('noah'))$$,'P0001','This request is closed','no recommendation after closing');

-- Day 14, a late job, and an answer after closing.
SELECT pg_temp.become('ella'); SELECT pg_temp.send('shop','dfwbl','builder','dallas');
RESET ROLE; SELECT pg_temp.become(''); DELETE FROM notifications;
SELECT is(run_request_jobs(now()+interval '8 days'),1,'a job that ran late asks one question, not two');
SELECT is((SELECT string_agg(day::text,',') FROM request_followups WHERE request_id=pg_temp.id('shop')),'7','the later one');
SELECT is(run_request_jobs(now()+interval '14 days'),1,'day 14 closes');
SELECT is((SELECT close_reason FROM service_requests WHERE id=pg_temp.id('shop')),'expired','with its reason');
SELECT is(pg_temp.told('ella','request_follow_up'),2::bigint,'and tells the buyer');
SELECT is(run_request_jobs(now()+interval '20 days'),0,'and nothing after that');
SET LOCAL ROLE authenticated; SELECT pg_temp.become('ella');
SELECT lives_ok($$SELECT answer_follow_up(pg_temp.id('shop'),'yes')$$,'an open question can still be answered: yes, someone else');
RESET ROLE;
SELECT is((SELECT (connected_at IS NOT NULL)::text||coalesce(connected_with::text,'-') FROM service_requests WHERE id=pg_temp.id('shop')),'true-','and counts as a connection');
SET LOCAL ROLE authenticated;

-- A connection confirmed on day 3 is not asked about again.
SELECT pg_temp.send('shop3','dfwbl','builder','dallas');
RESET ROLE; SELECT pg_temp.become(''); SELECT run_request_jobs(now()+interval '3 days');
SET LOCAL ROLE authenticated; SELECT pg_temp.become('ella'); SELECT answer_follow_up(pg_temp.id('shop3'),'yes');
RESET ROLE; SELECT pg_temp.become('');
SELECT is(run_request_jobs(now()+interval '7 days'),0,'day 7 stays quiet');

-- The first interested provider plays a milestone for the buyer, once per request.
SELECT is((SELECT count(*) FROM reward_inbox i JOIN service_requests r ON r.buyer_id=i.user_id AND r.id=pg_temp.id('film') WHERE i.kind='milestone'),1::bigint,'one milestone for the first interest');
SELECT is((SELECT count(*) FROM push_rules WHERE type LIKE 'request\_%' AND topic='requests' AND private),5::bigint,'request alerts reach phones, without their text');

-- Leaving, points, and a member who may not use the app.
DELETE FROM group_members WHERE user_id=pg_temp.id('ella') AND group_id=pg_temp.id('dfwbl');
SELECT is((SELECT close_reason FROM service_requests WHERE id=pg_temp.id('shop3')),'left_league','leaving the league closes the request');
SELECT is((SELECT count(*) FROM point_activities WHERE created_at=now() AND action_type<>'manual_adjustment'),0::bigint,'requests earn no points');
SET LOCAL ROLE authenticated; SELECT pg_temp.become('jules');
SELECT throws_ok($$SELECT pg_temp.send('x','sflbl','video','miami','arif')$$,'P0001','Sign in to continue','an applicant cannot send');
SELECT is((SELECT count(*) FROM my_requests())+(SELECT count(*) FROM requests_for_me()),0::bigint,'nor list');
RESET ROLE; SELECT pg_temp.become('');
SELECT * FROM finish();
ROLLBACK;
