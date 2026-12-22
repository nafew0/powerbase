-- Run against the seeded Astra database after create-local-admin.sh --alt.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(16);
SELECT is(count(DISTINCT group_id),4::bigint,'posts cover all four leagues') FROM posts;
SELECT is(count(*),14::bigint,'eight trades, five subjects and Other') FROM trades;
SELECT is(count(DISTINCT group_id),4::bigint,'markets cover every league') FROM markets;
SELECT set_config('request.jwt.claim.sub',(SELECT id::text FROM profiles WHERE username='maya'),true);
SET LOCAL ROLE authenticated;
SELECT is(count(*),2::bigint,'Maya belongs to two leagues') FROM group_members
    WHERE user_id=auth.uid() AND group_id IN (SELECT id FROM groups WHERE kind='league');
SELECT throws_ok($$INSERT INTO groups (slug,name,created_by) VALUES ('test','Test',auth.uid())$$,
    '42501',NULL,'members cannot create leagues');
SELECT throws_ok($$INSERT INTO trades (scope,name) VALUES ('regional','Test')$$,
    '42501',NULL,'members cannot add trades');
SELECT throws_ok($$INSERT INTO markets (group_id,name) SELECT id,'Test' FROM groups WHERE slug='esmg'$$,
    '42501',NULL,'members cannot add markets');
SELECT throws_ok($$INSERT INTO posts (author_id,content,group_id) SELECT auth.uid(),'Test',id FROM groups WHERE slug='mibl'$$,
    '42501',NULL,'posting requires membership');
SELECT throws_ok($$INSERT INTO posts (author_id,content) VALUES (auth.uid(),'Test')$$,
    '42501',NULL,'membership policy rejects a missing league');
SELECT throws_ok($$INSERT INTO group_members (user_id,role,group_id) SELECT auth.uid(),'admin',id FROM groups WHERE slug='mibl'$$,
    '42501',NULL,'cannot join as an admin');
SELECT lives_ok($$INSERT INTO group_members (user_id,role,group_id) SELECT auth.uid(),'member',id FROM groups WHERE slug='mibl'$$,
    'another membership is allowed');
SELECT lives_ok($$INSERT INTO posts (author_id,content,group_id) SELECT auth.uid(),'Test',id FROM groups WHERE slug='mibl'$$,
    'posting succeeds after joining');
SELECT throws_ok($$UPDATE posts SET group_id=(SELECT id FROM groups WHERE slug='esmg') WHERE author_id=auth.uid()$$,
    'P0001','Post league and author cannot change','editing cannot change the audience');
SELECT is(count(*),0::bigint,'unrelated conversations are private') FROM messages
    WHERE sender_id<>auth.uid() AND recipient_id<>auth.uid();
RESET ROLE;
SELECT set_config('request.jwt.claim.sub',(SELECT id::text FROM profiles WHERE role='superadmin' LIMIT 1),true);
SET LOCAL ROLE authenticated;
SELECT lives_ok($$INSERT INTO groups (slug,name,created_by) VALUES ('test','Test',auth.uid())$$,
    'admin creates a league');
SELECT throws_ok($$INSERT INTO posts (author_id,content) VALUES (auth.uid(),'Test')$$,
    '23502',NULL,'even an admin must specify a league');
SELECT * FROM finish();
ROLLBACK;
