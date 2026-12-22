-- P9 metrics: the five weekly numbers, where members come from, what waits.
-- The scripted weeks are in March 2025, long before the demo data, across the
-- change to summer time on March 9. Rolls back.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT no_plan();

CREATE FUNCTION pg_temp.ny(p text) RETURNS timestamptz LANGUAGE sql IMMUTABLE AS $$ SELECT p::timestamp AT TIME ZONE 'America/New_York' $$;
CREATE FUNCTION pg_temp.member(p_handle text, p_approved timestamptz) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE uid uuid := gen_random_uuid();
BEGIN
    INSERT INTO auth.users (id,instance_id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
    VALUES (uid,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',p_handle||'@p9.example.test',now(),'{}',
        jsonb_build_object('username',p_handle,'display_name',initcap(p_handle)),now(),now());
    IF p_approved IS NOT NULL THEN UPDATE profiles SET member_status='approved', approved_at=p_approved WHERE id=uid; END IF;
    RETURN uid;
END $$;
CREATE TEMP TABLE t AS SELECT
    pg_temp.member('p9_ana',pg_temp.ny('2025-02-24 00:00')) AS ana,   -- second week: March 3 to 9
    pg_temp.member('p9_bob',pg_temp.ny('2025-02-24 23:59')) AS bob,   -- the same days
    pg_temp.member('p9_cal',pg_temp.ny('2025-03-02 23:59')) AS cal,   -- March 9 to 15
    pg_temp.member('p9_dee',pg_temp.ny('2025-03-03 00:00')) AS dee,   -- March 10 to 16
    pg_temp.member('p9_new',pg_temp.ny('2025-03-18 10:00')) AS new,
    pg_temp.member('p9_gone',pg_temp.ny('2025-02-25 10:00')) AS gone,
    pg_temp.member('p9_boss',pg_temp.ny('2025-02-25 10:00')) AS boss,
    pg_temp.member('p9_wait',NULL) AS waiting,
    (SELECT id FROM profiles WHERE username='sara') AS sara, (SELECT id FROM profiles WHERE username='maya') AS maya,
    (SELECT id FROM groups WHERE slug='esmg') AS league;
GRANT SELECT ON t TO authenticated, anon;
CREATE FUNCTION pg_temp.login(p_user uuid) RETURNS void LANGUAGE sql AS $$ SELECT set_config('request.jwt.claim.sub',COALESCE(p_user::text,''),true) $$;
UPDATE profiles SET is_banned=true WHERE id=(SELECT gone FROM t);
UPDATE profiles SET role='admin' WHERE id=(SELECT boss FROM t);
CREATE FUNCTION pg_temp.week(p_week text, p_keys text[]) RETURNS text LANGUAGE sql AS $$
    SELECT (SELECT string_agg(coalesce(w->>k,'-'),' ' ORDER BY n) FROM unnest(p_keys) WITH ORDINALITY AS u(k,n))
    FROM jsonb_array_elements(public.admin_metrics(pg_temp.ny('2025-03-19 12:00'),3)->'weeks') w WHERE w->>'week'=p_week $$;

-- Requests: (sent, first interest after, talked after)
INSERT INTO service_requests (buyer_id,group_id,trade_id,market_id,details,created_at,opens_at,closes_at,first_interest_at,connected_at)
SELECT ana,league,(SELECT id FROM trades WHERE name='CRM'),(SELECT id FROM markets WHERE group_id=league LIMIT 1),'A scripted request for the metrics',
    r.sent,r.sent,r.sent+interval '14 days',r.sent+r.interest,r.sent+r.talked
FROM t,(VALUES
    (pg_temp.ny('2025-03-02 23:59'),interval '48 hours',interval '5 days'),   -- the week of Feb 24; exactly 48 hours counts
    (pg_temp.ny('2025-03-03 00:00'),interval '48 hours 1 second',NULL),       -- the week of March 3; one second late
    (pg_temp.ny('2025-03-08 12:00'),interval '10 hours',interval '9 days'),   -- 48 real hours across the clock change
    (pg_temp.ny('2025-03-09 23:59'),NULL,NULL),                               -- still March 3
    (pg_temp.ny('2025-03-17 09:00'),interval '1 hour',interval '2 hours'),    -- 51 hours old: answered, not asked yet
    (pg_temp.ny('2025-03-18 09:00'),interval '1 hour',NULL)                   -- younger than 48 hours: not counted
) AS r(sent,interest,talked);

-- Visits. Measured from March 1 on.
DELETE FROM member_visits; DELETE FROM admin_minutes;
INSERT INTO member_visits SELECT ana,d FROM t,(VALUES (date '2025-03-01'),(date '2025-03-09')) v(d);            -- the last day of the second week
INSERT INTO member_visits SELECT bob,d FROM t,(VALUES (date '2025-03-02'),(date '2025-03-10')) v(d);            -- a day before and a day after
INSERT INTO member_visits SELECT cal,date '2025-03-09' FROM t;                                                   -- its first day
INSERT INTO admin_minutes (user_id,day,minutes) SELECT sara,d,m FROM t,(VALUES (date '2025-03-05',40),(date '2025-03-09',5),(date '2025-03-17',12)) a(d,m);
INSERT INTO admin_minutes (user_id,day,minutes) SELECT boss,date '2025-03-09',15 FROM t;

-- Who may ask -----------------------------------------------------------------------------
SET LOCAL ROLE authenticated;
SELECT pg_temp.login((SELECT maya FROM t));
SELECT throws_ok($$SELECT admin_metrics()$$,'42501','Admin required','a member gets no metrics');
SELECT throws_ok($$SELECT admin_sources()$$,'42501','Admin required','no sources');
SELECT throws_ok($$SELECT admin_waiting()$$,'42501','Admin required','no waiting list');
SELECT throws_ok($$SELECT log_admin_minute()$$,'42501','Admin required','and logs no admin time');
SELECT throws_ok($$SELECT * FROM member_visits$$,'42501',NULL,'nobody reads visits');
SELECT throws_ok($$INSERT INTO member_visits VALUES (auth.uid(),current_date)$$,'42501',NULL,'or writes them');
SELECT pg_temp.login((SELECT waiting FROM t));
SELECT throws_ok($$SELECT admin_waiting()$$,'42501','Admin required','an applicant gets nothing');
SELECT pg_temp.login(NULL);
SELECT throws_ok($$SELECT admin_metrics()$$,'42501','Admin required','nor does an unknown caller');
SELECT pg_temp.login((SELECT sara FROM t));
SELECT throws_ok($$SELECT * FROM admin_minutes$$,'42501',NULL,'admins see totals only, not who worked when');

-- The five numbers -------------------------------------------------------------------------
SELECT is((SELECT string_agg(w->>'week'||CASE WHEN (w->>'running')::boolean THEN '*' ELSE '' END,' ' ORDER BY n)
    FROM jsonb_array_elements(admin_metrics(pg_temp.ny('2025-03-19 12:00'),3)->'weeks') WITH ORDINALITY x(w,n)),
    '2025-02-24 2025-03-03 2025-03-10 2025-03-17*','three finished weeks and the running one, on Mondays');
SELECT is(admin_metrics(pg_temp.ny('2025-03-17 00:00'),1)->'weeks'->1->>'week','2025-03-17','a new week starts on Monday at midnight');
SELECT is(admin_metrics(pg_temp.ny('2025-03-16 23:59:59'),1)->'weeks'->1->>'week','2025-03-10','and not a second earlier');
SELECT is(pg_temp.week('2025-02-24',ARRAY['members']),'3','approved by Sunday night: Ana, Bob and Cal, no admin and no removed member');
SELECT is(pg_temp.week('2025-03-03',ARRAY['members']),'4','then Dee, approved at Monday midnight');
SELECT is(pg_temp.week('2025-03-17',ARRAY['members']),'5','and the newest this week');
SELECT is(pg_temp.week('2025-02-24',ARRAY['requests','answered','asked','connected']),'1 1 1 1','48 hours exactly counts as answered');
SELECT is(pg_temp.week('2025-03-03',ARRAY['requests','answered','asked','connected']),'3 1 3 1','one second later does not');
SELECT is(pg_temp.week('2025-03-10',ARRAY['requests','answered','asked','connected']),'0 0 0 0','a week without requests has none');
SELECT is(pg_temp.week('2025-03-17',ARRAY['requests','answered','asked','connected']),'1 1 0 0','young requests wait until they had their time');
SELECT is(pg_temp.week('2025-02-24',ARRAY['finished','returned']),'0 0','nobody finished a second week yet');
SELECT is(pg_temp.week('2025-03-03',ARRAY['finished','returned']),'2 1','Ana came back on the last day, Bob a day before and a day after');
SELECT is(pg_temp.week('2025-03-10',ARRAY['finished','returned']),'3 1','Cal came back on the first day; Dee did not, and neither did the member who was removed');
SELECT is(pg_temp.week('2025-02-24',ARRAY['admin_minutes']),'-','no admin time before it was measured');
SELECT is(pg_temp.week('2025-03-03',ARRAY['admin_minutes']),'60','all admins together, Sunday included');
SELECT is(pg_temp.week('2025-03-10',ARRAY['admin_minutes']),'0','a week without admin work is zero, not unknown');
RESET ROLE; DELETE FROM member_visits WHERE day<'2025-03-04'; SET LOCAL ROLE authenticated;
SELECT is(pg_temp.week('2025-03-03',ARRAY['finished','returned']),'0 0','a second week that was only half measured is left out');

-- The measures ------------------------------------------------------------------------------
RESET ROLE;
DELETE FROM member_visits; DELETE FROM admin_minutes;
SET LOCAL ROLE authenticated; SELECT pg_temp.login((SELECT maya FROM t));
UPDATE profiles SET is_online=false,last_seen_at=now()+interval '1 second' WHERE id=auth.uid();
RESET ROLE; SELECT is((SELECT count(*) FROM member_visits),0::bigint,'leaving is not a visit'); SET LOCAL ROLE authenticated;
UPDATE profiles SET is_online=true,last_seen_at=now()+interval '2 seconds' WHERE id=auth.uid();
UPDATE profiles SET is_online=true,last_seen_at=now()+interval '3 seconds' WHERE id=auth.uid();
RESET ROLE; SELECT is((SELECT string_agg(user_id::text||day,' ') FROM member_visits),(SELECT maya::text||et_day(now()) FROM t),'opening the app is one visit a day'); SET LOCAL ROLE authenticated;
SELECT pg_temp.login((SELECT sara FROM t));
SELECT log_admin_minute(); SELECT log_admin_minute();
RESET ROLE; SELECT is((SELECT sum(minutes) FROM admin_minutes),1::bigint,'the same minute counts once');
UPDATE admin_minutes SET last_at=now()-interval '1 minute'; SET LOCAL ROLE authenticated; SELECT log_admin_minute();
RESET ROLE; SELECT is((SELECT sum(minutes) FROM admin_minutes),2::bigint,'the next one adds up');

-- Where members come from ---------------------------------------------------------------------
INSERT INTO qr_sources (code,label) VALUES ('p9shirt','P9 shirt'),('p9empty','P9 empty');
INSERT INTO applications (user_id,email,name,intent,league_ids,contribution,heard_from,source_code,status,submitted_at)
SELECT id,'x@p9.example.test','Someone','find',ARRAY[league],'I can help with many things','A shirt',code,status::member_status,sent FROM t,LATERAL (VALUES
    (ana,'p9shirt','approved',now()-interval '1 day'),(bob,'p9shirt','approved',now()-interval '1 year'),(waiting,'p9shirt','pending',now()),(cal,NULL,'approved',now()-interval '1 year')) a(id,code,status,sent);
INSERT INTO invites (email,name,league_ids,invited_by,accepted_at,accepted_by,expires_at,sent_at) SELECT x.email,'Guest',ARRAY[league],boss,x.at,x.who,x.ends,x.sent
FROM t,LATERAL (VALUES ('a@p9.example.test',now(),dee,now()+interval '1 day',now()),('b@p9.example.test',NULL,NULL,now()+interval '1 day',now()),
    ('c@p9.example.test',NULL,NULL,now()-interval '1 day',now()-interval '1 year')) x(email,at,who,ends,sent);
INSERT INTO applications (user_id,email,name,intent,league_ids,invite_id,status) SELECT dee,'a@p9.example.test','Dee','find',ARRAY[league],(SELECT id FROM invites WHERE email='a@p9.example.test'),'approved' FROM t;
SET LOCAL ROLE authenticated;
CREATE TEMP TABLE s AS SELECT admin_sources() AS j;
SELECT is((SELECT string_agg(concat_ws(' ',x->>'label',x->>'applied',x->>'approved',x->>'waiting',x->>'applied_recent',x->>'approved_recent'),' / ' ORDER BY x->>'label')
    FROM s,jsonb_array_elements(j->'sources') x WHERE x->>'label' LIKE 'P9%'),'P9 empty 0 0 0 0 0 / P9 shirt 3 2 1 2 1','each QR code has its applications and approvals');
SELECT is((SELECT (x->>'approved')::int FROM s,jsonb_array_elements(j->'sources') x WHERE x->>'label'='No QR code'),
    (SELECT count(*)::int FROM applications WHERE source_code IS NULL AND contribution IS NOT NULL AND status='approved'),'people without a code have their own line, without the invited');
SELECT is((SELECT concat_ws(' ',x->>'sent',x->>'joined',x->>'waiting',x->>'sent_recent',x->>'joined_recent') FROM s,jsonb_array_elements(j->'invites') x WHERE x->>'label'='P9_boss'),
    '3 1 1 2 1','each admin has their invitations');

-- What waits -------------------------------------------------------------------------------------
CREATE TEMP TABLE w AS SELECT admin_waiting() AS j;
SELECT is((SELECT (j#>>'{applications,count}')::bigint FROM w),(SELECT count(*) FROM applications WHERE status='pending'),'applications');
SELECT is((SELECT (j#>>'{applications,oldest}')::timestamptz FROM w),(SELECT min(submitted_at) FROM applications WHERE status='pending'),'with the oldest one');
SELECT is((SELECT (j#>>'{points,count}')::bigint FROM w),1::bigint,'the open points report');
SELECT is((SELECT (j#>>'{requests,count}')::bigint FROM w),(SELECT (admin_requests('waiting')->>'total')::bigint),'requests without a provider match the Requests page');
SELECT is((SELECT (j#>>'{requests,with_holder}')::bigint FROM w),1::bigint,'one of them is still with its badge holder');
SELECT is((SELECT (j#>>'{week_one,count}')::bigint FROM w),(SELECT count(DISTINCT user_id) FROM week_one_checks WHERE needs_review),'members to review after week one');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
