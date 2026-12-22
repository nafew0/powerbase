-- Local demo only. The auth trigger creates each profile. Business fields arrive in P4.
INSERT INTO trades (scope,name) VALUES
 ('regional','Real Estate Agency / Brokerage'),('regional','Videographer'),('regional','Content Creator'),
 ('regional','P&C Insurance Agent'),('regional','Life Insurance Agent'),('regional','Health Insurance Agent'),
 ('regional','Contractor'),('regional','Builder'),('esmg','Marketing'),('esmg','Sales'),('esmg','CRM'),
 ('esmg','Digital Marketing'),('esmg','Website'),('all','Other');

-- Sample areas pending Dylan's list.
INSERT INTO markets (group_id,name)
SELECT g.id, unnest(CASE slug
 WHEN 'esmg' THEN ARRAY['Worldwide','United States','Canada','United Kingdom','Bangladesh']
 WHEN 'sflbl' THEN ARRAY['Miami','Fort Lauderdale','Boca Raton','West Palm Beach','Hollywood']
 WHEN 'dfwbl' THEN ARRAY['Dallas','Fort Worth','McKinney','Plano','Arlington']
 WHEN 'mibl' THEN ARRAY['Detroit','Ann Arbor','Kalamazoo','Lansing','Grand Rapids']
 END) FROM groups g;

DO $$
DECLARE
    person record;
    uid uuid;
    league uuid;
    thread uuid;
    provider uuid;
    buyer uuid;
    item record;
BEGIN
    FOR person IN SELECT * FROM (VALUES
        ('arif','Arif Khan','sflbl','Videographer in Miami. I film local businesses at work.'),
        ('maya','Maya Reyes','sflbl','Looking for help launching my Miami café.'),
        ('noah','Noah Hill','dfwbl','Builder in Fort Worth specializing in small shops.'),
        ('ella','Ella Kim','dfwbl','Looking for a builder for a second location.'),
        ('imani','Imani Lee','mibl','Detroit contractor specializing in historic homes.'),
        ('ben','Ben Patel','mibl','Looking for local help renovating a duplex.'),
        ('sara','Sara Ali','esmg','I help small teams organize leads in their CRM.'),
        ('leo','Leo Moore','esmg','Looking for a better sales workflow.')
    ) AS people(handle,full_name,slug,bio) LOOP
        uid := gen_random_uuid();
        INSERT INTO auth.users (id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,
            raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
        VALUES (uid,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',person.handle||'@example.test',
            extensions.crypt('PowerBaseDemo1!',extensions.gen_salt('bf')),now(),
            '{"provider":"email","providers":["email"]}',jsonb_build_object('username',person.handle,'display_name',person.full_name),
            now(),now(),'','','','');
        INSERT INTO auth.identities (provider_id,user_id,identity_data,provider,created_at,updated_at)
        VALUES (uid::text,uid,jsonb_build_object('sub',uid,'email',person.handle||'@example.test','email_verified',true),'email',now(),now());
        UPDATE profiles SET member_status='approved',bio=person.bio WHERE id=uid;
        INSERT INTO group_members (group_id,user_id)
        SELECT id,uid FROM groups WHERE slug=person.slug OR (slug='esmg' AND person.handle IN ('arif','maya'));
    END LOOP;

    FOR item IN SELECT * FROM (VALUES
        ('esmg','sara','leo','How do you follow up?','I keep one next step and a date on every lead. What works for your team?','We use a shared inbox. I want to try the date idea this week.',4),
        ('mibl','imani','ben','Restoring Detroit homes','We saved the original oak floors in a 1920s duplex this week.','What should I look for before deciding to refinish mine?',3),
        ('dfwbl','noah','ella','Planning a second shop','Measure your largest delivery before you set the width of the back door.','Our coffee roaster barely fit through the first shop door!',2),
        ('sflbl','arif','maya','A morning in Miami','I film cafés before opening so the team can work without a camera in the way.','Could we get a shot of the first batch of bread coming out?',1)
    ) AS topics(slug,seller,client,title,body,reply,hours) LOOP
        SELECT id INTO league FROM groups WHERE slug=item.slug;
        SELECT id INTO provider FROM profiles WHERE username=item.seller;
        SELECT id INTO buyer FROM profiles WHERE username=item.client;
        INSERT INTO posts (group_id,author_id,title,content,created_at)
        VALUES (league,provider,item.title,item.body,now()-make_interval(hours=>item.hours)) RETURNING id INTO thread;
        INSERT INTO comments (post_id,author_id,content,created_at)
        VALUES (thread,buyer,item.reply,now()-make_interval(hours=>item.hours)+interval '5 minutes');
        IF item.hours <= 3 THEN
            INSERT INTO messages (sender_id,recipient_id,content,is_read,read_at,created_at) VALUES
            (buyer,provider,'Could we talk about your post this week?',true,now()-interval '25 minutes',now()-interval '30 minutes'),
            (provider,buyer,'Absolutely. Would Thursday morning work?',false,null,now()-interval '20 minutes');
        END IF;
    END LOOP;
END $$;

-- P3. All addresses are local fixtures. The bootstrap script creates the
-- separate superadmin. Use a regular demo admin for invitation attribution.
UPDATE profiles SET role='admin' WHERE username='sara';
INSERT INTO qr_sources(code,label,created_by) SELECT 'meetup','Miami meetup',id FROM profiles WHERE username='sara';
INSERT INTO invites(name,email,league_ids,invited_by)
SELECT 'Jamie Reed','jamie@example.test',ARRAY[g.id],p.id FROM groups g,profiles p
WHERE g.slug='esmg' AND p.username='sara';

DO $$
DECLARE person record; uid uuid;
BEGIN
    FOR person IN SELECT * FROM (VALUES
        ('jules','Jules Cole','sflbl','meetup','A business card'),
        ('amina','Amina Clark','dfwbl',NULL,'A colleague'),
        ('rory','Rory Shah','mibl',NULL,'A local event')
    ) AS people(handle,full_name,slug,source,heard) LOOP
        uid:=gen_random_uuid();
        INSERT INTO auth.users (id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,
            raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
        VALUES (uid,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',person.handle||'@example.test',
            extensions.crypt('PowerBaseDemo1!',extensions.gen_salt('bf')),now(),
            '{"provider":"email","providers":["email"]}',jsonb_build_object('username',person.handle,'display_name',person.full_name),
            now(),now(),'','','','');
        INSERT INTO auth.identities (provider_id,user_id,identity_data,provider,created_at,updated_at)
        VALUES (uid::text,uid,jsonb_build_object('sub',uid,'email',person.handle||'@example.test','email_verified',true),'email',now(),now());
        INSERT INTO applications(user_id,email,name,league_ids,intent,contribution,heard_from,source_code)
        SELECT uid,person.handle||'@example.test',person.full_name,ARRAY[g.id],'find',
            'I will share detailed referrals for the local businesses I hire.',person.heard,person.source
        FROM groups g WHERE g.slug=person.slug;
    END LOOP;
END $$;

-- A sample classroom (Opus): two modules, a video lesson and text lessons.
DO $$
DECLARE teacher uuid; room uuid; first_module uuid; second_module uuid;
BEGIN
    SELECT id INTO teacher FROM profiles WHERE username='sara';
    INSERT INTO groups (slug,name,description,kind,layout_mode,created_by)
    VALUES ('sales-basics','Sales basics','Four short lessons on turning a first conversation into a customer.','classroom','learn',teacher)
    RETURNING id INTO room;
    INSERT INTO group_members (group_id,user_id) SELECT room,id FROM profiles WHERE username='maya';
    INSERT INTO modules (group_id,title,description,display_order,created_by)
    VALUES (room,'Start here','What this class covers and how to use it.',0,teacher) RETURNING id INTO first_module;
    INSERT INTO modules (group_id,title,description,display_order,created_by)
    VALUES (room,'The first conversation','Listen first, then offer one clear next step.',1,teacher) RETURNING id INTO second_module;
    INSERT INTO recordings (group_id,module_id,title,description,content,video_url,video_platform,video_id,display_order,published_by) VALUES
    (room,first_module,'Welcome','A sample video lesson.','<p>Watch the video, then mark the lesson complete.</p>',
        'https://www.youtube.com/watch?v=aqz-KE-bpKQ','youtube','aqz-KE-bpKQ',0,teacher),
    (room,first_module,'How to use this class',NULL,'<h2>Three steps</h2><ol><li>Read or watch the lesson.</li><li>Ask a question below it.</li><li>Mark it complete.</li></ol>',NULL,NULL,NULL,1,teacher),
    (room,second_module,'Ask before you pitch',NULL,'<p>Write down <strong>three questions</strong> you will ask before you talk about price.</p>',NULL,NULL,NULL,0,teacher),
    (room,second_module,'One next step',NULL,'<p>End every conversation with one date and one action.</p>',NULL,NULL,NULL,1,teacher);
    INSERT INTO comments (recording_id,author_id,content)
    SELECT r.id,p.id,'My three questions: budget, deadline, and who decides.' FROM recordings r,profiles p
    WHERE r.title='Ask before you pitch' AND p.username='maya';
END $$;

-- Sample events (Opus), always in the coming days.
DO $$
DECLARE host uuid; call uuid; meetup uuid;
BEGIN
    SELECT id INTO host FROM profiles WHERE username='sara';
    INSERT INTO events (title,description,start_time,end_time,is_virtual,meeting_url,group_id,created_by)
    SELECT 'Sales basics live class','Bring one question from this week''s lessons.',
        date_trunc('hour',now())+interval '3 days',date_trunc('hour',now())+interval '3 days 1 hour',true,'https://example.com/sales-basics',id,host
    FROM groups WHERE slug='sales-basics' RETURNING id INTO call;
    INSERT INTO events (title,description,start_time,end_time,is_virtual,location,group_id,created_by)
    SELECT 'Miami coffee meetup','Meet other South Florida members.',
        date_trunc('hour',now())+interval '6 days',date_trunc('hour',now())+interval '6 days 2 hours',false,'Wynwood, Miami',id,host
    FROM groups WHERE slug='sflbl' RETURNING id INTO meetup;
    INSERT INTO events (title,start_time,end_time,is_virtual,created_by)
    VALUES ('Welcome call for new members',date_trunc('hour',now())+interval '9 days',date_trunc('hour',now())+interval '9 days 1 hour',true,host);
    INSERT INTO event_attendees (event_id,user_id,status)
    SELECT call,id,'going'::rsvp_status FROM profiles WHERE username='maya'
    UNION ALL SELECT meetup,id,'going' FROM profiles WHERE username IN ('maya','arif');
END $$;
