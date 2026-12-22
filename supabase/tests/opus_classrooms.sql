-- Run against a freshly seeded database after create-local-admin.sh. Rolls back.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(21);
CREATE TEMP TABLE t AS SELECT
    (SELECT id FROM groups WHERE slug='sales-basics') AS room,
    (SELECT id FROM groups WHERE slug='esmg') AS league,
    (SELECT id FROM modules WHERE title='Start here') AS module,
    (SELECT id FROM profiles WHERE username='sara') AS sara,
    (SELECT id FROM profiles WHERE username='maya') AS maya,
    (SELECT id FROM profiles WHERE username='jules') AS jules;
GRANT SELECT ON t TO authenticated;
SELECT is(count(*),4::bigint,'the four leagues stay leagues') FROM groups WHERE kind='league';
SELECT throws_ok($$UPDATE groups SET kind='league' WHERE slug='sales-basics'$$,'P0001',NULL,'a classroom cannot become a league');
SELECT throws_ok($$INSERT INTO markets (group_id,name) SELECT room,'Test' FROM t$$,'P0001',NULL,'markets belong to leagues');
SELECT throws_ok($$INSERT INTO invites (name,email,league_ids) SELECT 'X','x@example.test',ARRAY[room] FROM t$$,'P0001',NULL,'an invite cannot name a classroom as a league');

SELECT set_config('request.jwt.claim.sub',(SELECT maya::text FROM t),true);
SET LOCAL ROLE authenticated;
SELECT is(jsonb_array_length(join_choices()->'leagues'),4,'the application form offers leagues only');
SELECT throws_ok($$INSERT INTO groups (slug,name,kind,created_by) VALUES ('mine','Mine','classroom',auth.uid())$$,'42501',NULL,'members cannot create classrooms');
SELECT is(count(*),4::bigint,'a member sees the lessons') FROM recordings WHERE group_id=(SELECT room FROM t);
SELECT throws_ok($$INSERT INTO modules (group_id,title,created_by) SELECT room,'Mine',auth.uid() FROM t$$,'42501',NULL,'a learner cannot add modules');
SELECT throws_ok($$INSERT INTO recordings (group_id,module_id,title,published_by) SELECT room,module,'Mine',auth.uid() FROM t$$,'42501',NULL,'a learner cannot add lessons');
SELECT lives_ok($$INSERT INTO lesson_completions (user_id,recording_id,module_id) SELECT auth.uid(),r.id,r.module_id FROM recordings r WHERE title='Welcome'$$,'a learner completes a lesson');
SELECT lives_ok($$INSERT INTO posts (author_id,content,group_id) SELECT auth.uid(),'A question',room FROM t$$,'a class member posts in the discussion');
RESET ROLE;

SELECT set_config('request.jwt.claim.sub',(SELECT sara::text FROM t),true);
SET LOCAL ROLE authenticated;
SELECT lives_ok($$INSERT INTO recordings (group_id,module_id,title,content,published_by) SELECT room,module,'Notes only','<p>Hi</p>',auth.uid() FROM t$$,'an admin adds a text lesson');
SELECT lives_ok($$INSERT INTO recordings (group_id,module_id,title,video_url,video_platform,video_id,published_by)
    SELECT room,module,'Clip','private:users/'||sara||'/groups/'||room||'/videos/1-clip.mp4','upload','clip.mp4',sara FROM t$$,'an admin adds an uploaded video');
SELECT throws_ok($$INSERT INTO recordings (group_id,module_id,title,video_url,video_platform,video_id,published_by)
    SELECT room,module,'Clip','private:users/'||maya||'/messages/1-secret.mp4','upload','x',sara FROM t$$,'23514',NULL,'a lesson cannot point at another private file');
SELECT throws_ok($$INSERT INTO recordings (group_id,module_id,title,video_url,video_platform,video_id,published_by)
    SELECT room,module,'Clip','private:users/'||sara||'/groups/'||league||'/videos/1-clip.mp4','upload','x',sara FROM t$$,'23514',NULL,'or at another group''s video');
SELECT throws_ok($$INSERT INTO recordings (group_id,module_id,title,video_platform,published_by) SELECT room,module,'Half','youtube',sara FROM t$$,'23514',NULL,'a video needs its address');
SELECT lives_ok($$UPDATE groups SET is_private=true WHERE slug='sales-basics'$$,'an admin makes the classroom private');
RESET ROLE;

UPDATE groups SET is_private=false WHERE slug='sales-basics';
SELECT set_config('request.jwt.claim.sub',(SELECT id::text FROM profiles WHERE username='noah'),true);
SET LOCAL ROLE authenticated;
SELECT is(count(*),2::bigint,'every member can open a public classroom''s modules without joining') FROM modules WHERE group_id=(SELECT room FROM t);
RESET ROLE;
UPDATE groups SET is_private=true WHERE slug='sales-basics';
DELETE FROM group_members WHERE group_id=(SELECT room FROM t) AND user_id=(SELECT maya FROM t);
SELECT set_config('request.jwt.claim.sub',(SELECT maya::text FROM t),true);
SET LOCAL ROLE authenticated;
SELECT is(count(*),0::bigint,'a private classroom hides its lessons from others') FROM recordings WHERE group_id=(SELECT room FROM t);
SELECT is(count(*),0::bigint,'and its modules') FROM modules WHERE group_id=(SELECT room FROM t);
RESET ROLE;
SELECT set_config('request.jwt.claim.sub',(SELECT jules::text FROM t),true);
SET LOCAL ROLE authenticated;
SELECT is(count(*),0::bigint,'a pending applicant sees no lessons') FROM recordings;
SELECT * FROM finish();
ROLLBACK;
