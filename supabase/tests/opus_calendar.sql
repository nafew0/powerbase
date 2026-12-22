-- Run against a freshly seeded database after create-local-admin.sh. Rolls back.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(19);
CREATE TEMP TABLE t AS SELECT
    (SELECT id FROM groups WHERE slug='sales-basics') AS room,
    (SELECT id FROM groups WHERE slug='sflbl') AS league,
    (SELECT id FROM events WHERE title='Sales basics live class') AS class_event,
    (SELECT id FROM events WHERE title='Welcome call for new members') AS open_event,
    (SELECT id FROM profiles WHERE username='maya') AS maya,
    (SELECT id FROM profiles WHERE username='noah') AS noah,
    (SELECT id FROM profiles WHERE username='jules') AS jules;
GRANT SELECT ON t TO authenticated;
SELECT is(count(*),0::bigint,'answering earned no points') FROM point_activities WHERE action_type='event_attended';

SELECT set_config('request.jwt.claim.sub',(SELECT noah::text FROM t),true);
SET LOCAL ROLE authenticated;
SELECT is(count(*),3::bigint,'a member sees community events and those of public groups') FROM events;
SELECT throws_ok($$INSERT INTO events (title,start_time,end_time,created_by) VALUES ('Mine',now(),now()+interval '1 hour',auth.uid())$$,'42501',NULL,'a member cannot add community events');
SELECT throws_ok($$INSERT INTO events (title,start_time,end_time,group_id,created_by) SELECT 'Mine',now(),now()+interval '1 hour',league,auth.uid() FROM t$$,'42501',NULL,'or league events');
SELECT lives_ok($$INSERT INTO event_attendees (event_id,user_id,status) SELECT open_event,auth.uid(),'going' FROM t$$,'a member answers');
SELECT lives_ok($$UPDATE event_attendees SET status='maybe' WHERE user_id=auth.uid()$$,'and changes the answer');
SELECT throws_ok($$INSERT INTO event_attendees (event_id,user_id,status) SELECT open_event,maya,'going' FROM t$$,'42501',NULL,'nobody answers for someone else');
UPDATE events SET title='Hacked' WHERE id=(SELECT open_event FROM t);
SELECT is(count(*),0::bigint,'a member cannot edit an event') FROM events WHERE title='Hacked';
DELETE FROM events WHERE id=(SELECT open_event FROM t);
SELECT is(count(*),1::bigint,'or delete one') FROM events WHERE id=(SELECT open_event FROM t);
RESET ROLE;
SELECT is(count(*),0::bigint,'still no points after answering') FROM point_activities WHERE action_type='event_attended';

-- A class moderator manages that class only.
UPDATE group_members SET role='moderator' WHERE group_id=(SELECT room FROM t) AND user_id=(SELECT maya FROM t);
SELECT set_config('request.jwt.claim.sub',(SELECT maya::text FROM t),true);
SET LOCAL ROLE authenticated;
SELECT lives_ok($$INSERT INTO events (title,start_time,end_time,group_id,created_by) SELECT 'Class call',now(),now()+interval '1 hour',room,auth.uid() FROM t$$,'a class moderator adds a class event');
SELECT throws_ok($$UPDATE events SET group_id=NULL WHERE title='Class call'$$,'42501',NULL,'but cannot turn it into a community event');
SELECT throws_ok($$UPDATE events SET group_id=(SELECT league FROM t) WHERE title='Class call'$$,'42501',NULL,'or move it to a league');
SELECT throws_ok($$INSERT INTO events (title,start_time,end_time,group_id,meeting_url,created_by) SELECT 'Bad',now(),now()+interval '1 hour',room,'javascript:alert(1)',auth.uid() FROM t$$,'23514',NULL,'a meeting link must be a web address');
RESET ROLE;

UPDATE groups SET is_private=true WHERE slug='sales-basics';
SELECT set_config('request.jwt.claim.sub',(SELECT noah::text FROM t),true);
SET LOCAL ROLE authenticated;
SELECT is(count(*),0::bigint,'a private class hides its events') FROM events WHERE group_id=(SELECT room FROM t);
SELECT is(count(*),0::bigint,'and who answered them') FROM event_attendees WHERE event_id=(SELECT class_event FROM t);
SELECT throws_ok($$INSERT INTO event_attendees (event_id,user_id,status) SELECT class_event,auth.uid(),'going' FROM t$$,'42501',NULL,'outsiders cannot answer them');
RESET ROLE;

SELECT set_config('request.jwt.claim.sub',(SELECT jules::text FROM t),true);
SET LOCAL ROLE authenticated;
SELECT is(count(*),0::bigint,'a pending applicant sees no events') FROM events;
SELECT is(count(*),0::bigint,'and no answers') FROM event_attendees;
SELECT * FROM finish();
ROLLBACK;
