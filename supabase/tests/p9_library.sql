-- P9 Library: who reads which guide, what admins may do, and what a text may hold.
-- Run against a freshly seeded database after create-local-admin.sh. Rolls back.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT no_plan();

CREATE TEMP TABLE t AS SELECT
    (SELECT id FROM profiles WHERE username='maya') AS maya, (SELECT id FROM profiles WHERE username='jules') AS jules,
    (SELECT id FROM profiles WHERE username='amina') AS amina, (SELECT id FROM profiles WHERE username='rory') AS rory,
    (SELECT id FROM profiles WHERE username='sara') AS sara, (SELECT id FROM profiles WHERE username='ben') AS ben,
    (SELECT id FROM library_guides WHERE slug='rules') AS rules, (SELECT id FROM library_guides WHERE slug='welcome') AS welcome,
    (SELECT id FROM library_guides WHERE slug='sales-examples') AS sales;
GRANT SELECT ON t TO authenticated, anon;
CREATE FUNCTION pg_temp.login(p_user uuid) RETURNS void LANGUAGE sql AS $$ SELECT set_config('request.jwt.claim.sub',COALESCE(p_user::text,''),true) $$;
CREATE FUNCTION pg_temp.shelf() RETURNS text LANGUAGE sql AS $$ SELECT string_agg(slug,' ' ORDER BY position) FROM public.library_guides $$;
UPDATE profiles SET member_status='declined' WHERE id=(SELECT amina FROM t);
UPDATE profiles SET is_banned=true WHERE id IN ((SELECT ben FROM t),(SELECT rory FROM t));

-- The first texts --------------------------------------------------------------------
SELECT is(pg_temp.shelf(),'rules welcome sales-examples','three guides to start with');
SELECT is((SELECT count(*) FROM library_guides WHERE title ~* 'reasons' OR body ~* 'reasons we market'),0::bigint,'Reasons We Market is not here before Dylan approves it');
SELECT is((SELECT string_agg(slug,' ' ORDER BY position) FROM library_guides WHERE while_waiting),'rules welcome','two of them are for applicants');
SELECT is((SELECT count(*) FROM library_guides g JOIN library_guide_versions v ON v.guide_id=g.id AND v.version=g.version AND v.body=g.body),3::bigint,'each has its first version kept');

-- Reading ----------------------------------------------------------------------------
SET LOCAL ROLE anon;
SELECT throws_ok($$SELECT * FROM library_guides$$,'42501',NULL,'a visitor reads nothing');
RESET ROLE;
SELECT pg_temp.login((SELECT jules FROM t)); SET LOCAL ROLE authenticated;
SELECT is(pg_temp.shelf(),'rules welcome','an applicant reads the rules and the welcome guide, and no other guide');
SELECT is((SELECT count(*) FROM library_guide_versions),0::bigint,'no earlier versions');
SELECT is((SELECT count(*) FROM posts)+(SELECT count(*) FROM comments)+(SELECT count(*) FROM groups)+(SELECT count(*) FROM messages)
    +(SELECT count(*) FROM service_requests)+(SELECT count(*) FROM business_profiles WHERE user_id<>auth.uid())
    +(SELECT count(*) FROM events)+(SELECT count(*) FROM modules)+(SELECT count(*) FROM achievements WHERE user_id<>auth.uid())
    +(SELECT count(*) FROM profiles WHERE id<>auth.uid()),0::bigint,'and nothing else in the community');
SELECT lives_ok($$SELECT mark_rules_read()$$,'an applicant finishes the rules');
SELECT lives_ok($$SELECT mark_rules_read()$$,'twice is fine');
SELECT isnt(rules_read_at(),NULL,'and the page knows it');
RESET ROLE;
SELECT is((SELECT count(*) FROM checklist_progress WHERE step_key='read_rules' AND user_id=(SELECT jules FROM t)),1::bigint,'the step is ticked once');
SET LOCAL ROLE authenticated;
SELECT throws_ok($$SELECT save_guide(rules,1,'Rules','','<p>x</p>') FROM t$$,'42501','Admin required','an applicant cannot write');
SELECT pg_temp.login((SELECT amina FROM t));
SELECT is(pg_temp.shelf(),NULL,'a declined applicant reads no guide');
SELECT throws_ok($$SELECT mark_rules_read()$$,'P0001',NULL,'and ticks nothing');
SELECT pg_temp.login((SELECT rory FROM t));
SELECT is(pg_temp.shelf(),NULL,'nor does a banned applicant');
SELECT pg_temp.login((SELECT ben FROM t));
SELECT is(pg_temp.shelf(),NULL,'nor a banned member');
SELECT pg_temp.login((SELECT maya FROM t));
SELECT is(pg_temp.shelf(),'rules welcome sales-examples','a member reads every published guide');
SELECT is((SELECT count(*) FROM library_guide_versions),0::bigint,'but not the earlier versions');
SELECT is(rules_read_at(),NULL,'and has not read the rules yet');

-- What members cannot do ----------------------------------------------------------------
SELECT throws_ok($$UPDATE library_guides SET title='Mine'$$,'42501',NULL,'no direct change');
SELECT throws_ok($$INSERT INTO library_guides (slug,title,position) VALUES ('mine','Mine too',9)$$,'42501',NULL,'no direct insert');
SELECT throws_ok($$DELETE FROM library_guides$$,'42501',NULL,'no delete');
SELECT throws_ok($$SELECT create_guide('Mine too')$$,'42501','Admin required','no new guide');
SELECT throws_ok($$SELECT save_guide(sales,1,'Mine too','','<p>x</p>') FROM t$$,'42501','Admin required','no saving');
SELECT throws_ok($$SELECT publish_guide(sales,false) FROM t$$,'42501','Admin required','no hiding');
SELECT throws_ok($$SELECT order_guides(ARRAY[sales,rules,welcome]) FROM t$$,'42501','Admin required','no new order');

-- Admins write ----------------------------------------------------------------------------
SELECT pg_temp.login((SELECT sara FROM t));
CREATE TEMP TABLE made AS SELECT create_guide('  Reasons & Results! ') AS id;
SELECT is((SELECT slug||'|'||title||'|'||position||'|'||(published_at IS NULL)||'|'||while_waiting FROM library_guides WHERE id=(SELECT id FROM made)),
    'reasons-results|Reasons & Results!|4|true|false','a new guide is hidden, last, and not for applicants');
CREATE TEMP TABLE more AS SELECT create_guide('Reasons, results') AS id;
INSERT INTO more SELECT create_guide('বাংলা গাইড');
SELECT is((SELECT string_agg(slug,' ' ORDER BY position) FROM library_guides WHERE id IN (SELECT id FROM more)),'reasons-results-2 guide','the same title gets its own address, and a title without Latin letters works');
SELECT throws_ok($$SELECT create_guide('  a ')$$,'P0001','Write a title of 3 to 80 characters','a title is needed');
SELECT throws_ok($$SELECT publish_guide(id,true) FROM made$$,'P0001','Write the guide first, then publish it','an empty guide is not published');
SELECT is((SELECT save_guide(id,1,'Reasons','Short.','<h2>One</h2><p>A guide with <strong>enough</strong> words to read, and <a href="/library/rules">a link</a> to follow.</p>') FROM made),2,'saving gives version 2');
SELECT is((SELECT save_guide(id,2,'Reasons','Short.','<h2>One</h2><p>A guide with <strong>enough</strong> words to read, and <a href="/library/rules">a link</a> to follow.</p>') FROM made),2,'saving the same text again changes nothing');
SELECT throws_ok($$SELECT save_guide(id,1,'Reasons','Late.','<p>Written on the old text</p>') FROM made$$,'PT409','Someone else saved this guide after you opened it','an old version cannot overwrite a newer one');
SELECT is((SELECT summary FROM library_guides WHERE id=(SELECT id FROM made)),'Short.','so the newer text stays');
SELECT is((SELECT string_agg(version||':'||title||':'||(saved_by=auth.uid()),' ' ORDER BY version) FROM library_guide_versions WHERE guide_id=(SELECT id FROM made)),
    '1:Reasons & Results!:true 2:Reasons:true','every version is kept with its writer');

SELECT throws_ok(format($$SELECT save_guide(id,2,'Reasons','',%L) FROM made$$,body),'P0001','This text holds formatting a guide cannot show',why) FROM (VALUES
    ('<p>x</p><script>alert(1)</script>','no script'), ('<p onclick="x()">x</p>','no event handler'), ('<img src="https://example.test/a.png">','no picture'),
    ('<a href="javascript:alert(1)">x</a>','no script address'), ('<a href="//example.test">x</a>','no address without a protocol'),
    ('<a href="http://example.test">x</a>','no plain http'), ('<a href="https://example.test" onclick="x()">x</a>','no second attribute'),
    ('<p style="color:red">x</p>','no style'), ('<p>1 < 2</p>','no loose bracket'), ('<iframe>x</iframe>','no frame'), ('<P>x</P>','small letters only')) AS bad(body,why);
SELECT throws_ok($$SELECT save_guide(id,2,'Re','','<p>x</p>') FROM made$$,'P0001','Write a title of 3 to 80 characters','the title is checked');
SELECT throws_ok($$SELECT save_guide(id,2,'Reasons',repeat('a',201),'<p>x</p>') FROM made$$,'P0001','Keep the short description under 200 characters','and the short description');

SELECT pg_temp.login((SELECT maya FROM t));
SELECT is((SELECT count(*) FROM library_guides WHERE id=(SELECT id FROM made)),0::bigint,'a member does not see a hidden guide');
SELECT pg_temp.login((SELECT sara FROM t));
SELECT lives_ok($$SELECT publish_guide(id,true) FROM made$$,'an admin publishes it');
SELECT pg_temp.login((SELECT maya FROM t));
SELECT is((SELECT count(*) FROM library_guides WHERE id=(SELECT id FROM made)),1::bigint,'and members read it');
SELECT pg_temp.login((SELECT jules FROM t));
SELECT is(pg_temp.shelf(),'rules welcome','applicants still do not');
SELECT pg_temp.login((SELECT sara FROM t));
SELECT throws_ok($$SELECT save_guide(id,2,'Reasons','','') FROM made$$,'P0001',NULL,'a published guide is not emptied');
SELECT throws_ok($$SELECT publish_guide(rules,false) FROM t$$,'P0001',NULL,'the rules cannot be hidden');
SELECT lives_ok($$SELECT publish_guide(welcome,false) FROM t$$,'the welcome guide can');
SELECT pg_temp.login((SELECT jules FROM t));
SELECT is(pg_temp.shelf(),'rules','and then applicants do not see it either');
SELECT pg_temp.login((SELECT sara FROM t));

-- Order -----------------------------------------------------------------------------------
SELECT throws_ok($$SELECT order_guides(ARRAY[sales,rules]) FROM t$$,'P0001','The list changed. Reload the page and try again.','a list with a guide missing is refused');
SELECT throws_ok($$SELECT order_guides(ARRAY[sales,sales,sales,sales,sales,sales]) FROM t$$,'P0001','The list changed. Reload the page and try again.','and one with a guide twice');
SELECT lives_ok($$SELECT order_guides((SELECT array_agg(id ORDER BY position DESC) FROM library_guides))$$,'the whole list in a new order is saved');
SELECT is(pg_temp.shelf(),'guide reasons-results-2 reasons-results sales-examples welcome rules','and read in that order');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
