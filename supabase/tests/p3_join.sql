-- Run after a local reset. No messages from these fixtures leave PostgreSQL.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT no_plan();

-- Preserve a conversation to prove that access depends on current approval.
INSERT INTO messages(sender_id,recipient_id,content)
SELECT a.id,b.id,'Private message' FROM profiles a,profiles b WHERE a.username='maya' AND b.username='jules';
SELECT set_config('test.maya',(SELECT id::text FROM profiles WHERE username='maya'),true);
SELECT set_config('test.sara',(SELECT id::text FROM profiles WHERE username='sara'),true);
SELECT set_config('test.jules',(SELECT id::text FROM profiles WHERE username='jules'),true);
SELECT set_config('test.lee',(SELECT id::text FROM profiles WHERE username='amina'),true);
SELECT set_config('test.rory',(SELECT id::text FROM profiles WHERE username='rory'),true);
SELECT set_config('test.esmg',(SELECT id::text FROM groups WHERE slug='esmg'),true);
INSERT INTO invites(name,email,league_ids,invited_by,expires_at)
VALUES ('Rory','rory@example.test',ARRAY[current_setting('test.esmg')::uuid],current_setting('test.sara')::uuid,now()-interval '1 day');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub',current_setting('test.jules'),true);
SELECT is((SELECT count(*) FROM profiles),1::bigint,'only own profile');
SELECT is((SELECT count(*) FROM applications),1::bigint,'only own application');
SELECT is((SELECT count(*) FROM group_members),0::bigint,'no directory membership data');
SELECT is((SELECT count(*) FROM posts),0::bigint,'pending cannot read posts');
SELECT is((SELECT count(*) FROM comments),0::bigint,'pending cannot read comments');
SELECT is((SELECT count(*) FROM messages),0::bigint,'pending cannot read even own messages');
SELECT is((SELECT count(*) FROM search_users('maya')),0::bigint,'member search guarded');
SELECT is((SELECT count(*) FROM search_posts('Miami')),0::bigint,'post search guarded');
SELECT is((SELECT count(*) FROM invites),0::bigint,'invitation addresses private');
SELECT throws_ok($$SELECT get_user_id_by_email('maya@example.test')$$,'42501',NULL,'no auth directory RPC');
SELECT throws_ok($$SELECT get_user_post_count(auth.uid())$$,'42501',NULL,'no indirect post counts');
SELECT throws_ok($$INSERT INTO messages(sender_id,recipient_id,content) VALUES(auth.uid(),current_setting('test.maya')::uuid,'Blocked')$$,
    '42501',NULL,'pending cannot send');
SELECT throws_ok($$SELECT review_application(current_setting('test.sara')::uuid,auth.uid(),true,NULL)$$,
    '42501',NULL,'client cannot impersonate an admin');
UPDATE profiles SET member_status='approved' WHERE id=auth.uid();
SELECT is((SELECT member_status::text FROM profiles WHERE id=auth.uid()),'pending','cannot self-approve');
SELECT is(claim_invite(),false,'another email cannot use an invite');
SELECT set_config('request.jwt.claim.sub',current_setting('test.rory'),true);
SELECT is(claim_invite(),false,'expired invite cannot be claimed');
SELECT set_config('request.jwt.claim.sub',current_setting('test.maya'),true);
SELECT ok(EXISTS(SELECT FROM posts),'approved reads posts');
SELECT ok(EXISTS(SELECT FROM messages),'approved reads own chat');
SELECT throws_ok($$UPDATE profiles SET invited_at=now() WHERE id=auth.uid()$$,'P0001',NULL,'cannot forge exemption');
SELECT throws_ok($$UPDATE profiles SET member_status='declined' WHERE id=auth.uid()$$,'P0001',NULL,'status is protected');
SELECT throws_ok($$INSERT INTO messages(sender_id,recipient_id,content) VALUES(auth.uid(),current_setting('test.jules')::uuid,'Blocked')$$,
    '42501',NULL,'cannot send to a pending member');

RESET ROLE;
SELECT set_config('request.jwt.claim.sub','',true);
SET LOCAL ROLE service_role;
SELECT throws_ok($$SELECT review_application(current_setting('test.maya')::uuid,current_setting('test.jules')::uuid,true,NULL)$$,
    'P0001','Admin required','review verifies admin role');
SELECT is(review_application(current_setting('test.sara')::uuid,current_setting('test.jules')::uuid,true,NULL),
    'jules@example.test','verified admin approves');
SELECT is(review_application(current_setting('test.sara')::uuid,current_setting('test.lee')::uuid,false,'Thanks for applying'),
    'amina@example.test','verified admin declines');
SELECT is((SELECT count(*) FROM notifications WHERE type='application_decision' AND user_id IN
    (current_setting('test.jules')::uuid,current_setting('test.lee')::uuid)),2::bigint,'both decisions create notifications');
UPDATE invites SET revoked_at=now(),expires_at=now()+interval '1 day' WHERE email='rory@example.test';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub',current_setting('test.jules'),true);
SELECT ok(EXISTS(SELECT FROM group_members gm JOIN groups g ON gm.group_id=g.id WHERE gm.user_id=auth.uid() AND g.slug='sflbl'),
    'approval joins the selected league');
SELECT ok(EXISTS(SELECT FROM messages),'chat opens upon approval');
SELECT set_config('request.jwt.claim.sub',current_setting('test.lee'),true);
SELECT is((SELECT reason FROM applications WHERE user_id=auth.uid()),'Thanks for applying','declined can see decision');
SELECT is((SELECT count(*) FROM posts),0::bigint,'declined cannot read posts');
SELECT is((SELECT count(*) FROM messages),0::bigint,'declined cannot read chat');
SELECT set_config('request.jwt.claim.sub',current_setting('test.rory'),true);
SELECT is(claim_invite(),false,'revoked invite cannot be claimed');
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','',true);
INSERT INTO invites(name,email,league_ids,invited_by)
VALUES ('Rory','rory@example.test',ARRAY[current_setting('test.esmg')::uuid],current_setting('test.sara')::uuid);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub',current_setting('test.rory'),true);
SELECT is(claim_invite(),true,'verified email accepts a valid invite');
SELECT is(claim_invite(),false,'only one acceptance');
SELECT ok(EXISTS(SELECT FROM profiles WHERE id=auth.uid() AND invited_at IS NOT NULL
    AND invited_by=current_setting('test.sara')::uuid AND member_status='approved'),'invited mark persisted');
SELECT is((SELECT count(*) FROM point_activities WHERE user_id=auth.uid()),0::bigint,'no points for invites');
RESET ROLE;
SELECT set_config('request.jwt.claim.sub','',true);
UPDATE profiles SET is_banned=true WHERE username='maya';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub',current_setting('test.maya'),true);
SELECT is((SELECT count(*) FROM messages),0::bigint,'banned cannot read chat');
SELECT * FROM finish();
ROLLBACK;
