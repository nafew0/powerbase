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

-- P5 (opus): a fortnight of points. Real posts and comments on past Eastern Time
-- days, counted by the real triggers, so history, streaks, boards, one closed week
-- and the week-one list all agree. Self-contained: needs only the demo members.
DO $$
DECLARE today date := et_day(now()); item record; league uuid; thread uuid; ids uuid[] := '{}';
BEGIN
    -- Joined two weeks ago; Leo eight days ago (nothing yet), Ella three days ago.
    UPDATE profiles SET approved_at = et_midnight(today - 14) WHERE username IN ('arif','maya','noah','imani','ben');
    UPDATE profiles SET approved_at = et_midnight(today - 8) WHERE username = 'leo';
    UPDATE profiles SET approved_at = et_midnight(today - 3) WHERE username = 'ella';

    INSERT INTO posts (group_id, author_id, title, content, is_pinned, is_welcome, created_at)
    SELECT g.id, p.id, 'Welcome to ' || g.name, 'Say hello below: your name, where you are based and what you do. Two honest sentences are plenty.',
        true, true, et_midnight(today - 14) + interval '8 hours'
    FROM groups g, profiles p WHERE g.slug IN ('esmg','sflbl') AND p.username = 'sara';

    -- Maya has posted every day for nine days and has not posted today.
    FOR item IN SELECT * FROM (VALUES
        ('arif','sflbl',13,'Hello from Miami','I am Arif, a videographer. I film small businesses at work and keep the crew to one person.'),
        ('imani','mibl',13,'Hi, I am Imani','I restore old homes in Detroit. Ask me anything about plaster, floors and windows.'),
        ('noah','dfwbl',12,'New here, builder in Fort Worth','I build out small shops. Happy to look at a floor plan before you sign a lease.'),
        ('arif','sflbl',12,'What a first shoot day looks like','One hour to look around, two hours of filming, then coffee. Nobody has to act.'),
        ('imani','mibl',12,'Before you paint old plaster','Let it dry for a month. Paint too early and it peels by spring.'),
        ('ben','mibl',11,'Hello from Lansing','I am renovating a duplex and learning as I go. Looking for people who have done it before.'),
        ('arif','sflbl',11,'Phone or camera?','A phone is fine for daily clips. Bring in a camera for the one video on your home page.'),
        ('noah','dfwbl',10,'Leave room for the delivery','Most new shops forget where the boxes go. Draw the delivery path first.'),
        ('maya','sflbl',9,'Opening a café in Little Havana','I am Maya. Twelve seats, one oven, and a lease that starts next month.'),
        ('imani','mibl',9,'A floor we saved this week','Ninety-year-old oak under two layers of carpet. Sand lightly, oil twice.'),
        ('maya','sflbl',8,'Sign design: what worked for you?','I have three sketches. The plain one reads best from across the street.'),
        ('noah','dfwbl',8,'Permit times right now','Plan on five weeks for a small change of use in Fort Worth.'),
        ('arif','sflbl',8,'Three shots every shop needs','The door opening, hands at work, and one happy customer.'),
        ('maya','sflbl',7,'First batch of bread','The oven runs hot on the left side. Turning the trays fixed it.'),
        ('imani','mibl',7,'Lead paint: test first','A test kit costs less than a sandwich. Please use one before you sand.'),
        ('maya','sflbl',6,'Hiring my first barista','I ask everyone to make me one drink and tell me a story about a bad day.'),
        ('noah','dfwbl',6,'One change that saved a client money','We kept the old counter and only replaced the top.'),
        ('maya','sflbl',5,'Menu prices are hard','I wrote down every cost for one sandwich. It was more than I thought.'),
        ('arif','sflbl',5,'Sound matters more than picture','Turn off the fridge for ten minutes while you record. Then turn it back on.'),
        ('maya','sflbl',4,'Soft opening in ten days','I am inviting thirty neighbors. What should I test first?'),
        ('noah','dfwbl',4,'Ask for the as-built drawings','Your landlord often has them. They save a week of measuring.'),
        ('maya','sflbl',3,'The espresso machine arrived','It needed a second socket. Check yours before delivery day.'),
        ('ben','mibl',3,'Two quotes, very different numbers','One includes the permits and one does not. Read the last page twice.'),
        ('maya','sflbl',2,'A regular before we open','A neighbor stops by every morning to ask if we are open yet. Soon.'),
        ('ella','dfwbl',2,'Second location, first questions','I run a coffee bar in Dallas and I am looking at a space in Plano.'),
        ('maya','sflbl',1,'One week of numbers','Forty people at the tasting, nine left an email address. I will write to each one.')
    ) AS p(handle, slug, days, title, body) LOOP
        SELECT id INTO league FROM groups WHERE slug = item.slug;
        INSERT INTO posts (group_id, author_id, title, content, created_at)
        SELECT league, id, item.title, item.body, et_midnight(today - item.days) + interval '10 hours' FROM profiles WHERE username = item.handle
        RETURNING id INTO thread;
        ids := ids || thread;
    END LOOP;

    -- n is the post's place in the list above; days is the day of the comment.
    FOR item IN SELECT * FROM (VALUES
        (1,'maya',13,'Welcome Arif. I will need a short film for my opening.'),
        (2,'ben',12,'Glad you are here. I have a plaster question for you soon.'),
        (3,'arif',11,'That is a generous offer. A floor plan check saves people so much.'),
        (4,'maya',11,'One person with a camera sounds much less scary than a crew.'),
        (5,'ben',11,'I was about to paint this weekend. You just saved me a month.'),
        (6,'imani',10,'Happy to share what I know, Ben. Start with the roof.'),
        (7,'noah',10,'I use my phone for every progress photo. It is always with me.'),
        (8,'arif',9,'The delivery path also makes a great opening shot, by the way.'),
        (9,'arif',9,'Congratulations Maya. Twelve seats is a lovely size for a first place.'),
        (9,'noah',9,'Check the grease trap rules before the lease starts. It surprises people.'),
        (9,'imani',8,'Save the old tile if there is any. Little Havana has beautiful floors.'),
        (10,'noah',8,'Oil over varnish every time. It is so much easier to repair later.'),
        (11,'arif',8,'The plain one. People read a sign for two seconds at most.'),
        (12,'maya',8,'Five weeks is good to know. I will plan my dates around that.'),
        (13,'imani',7,'Hands at work is the one everybody remembers. Great list.'),
        (13,'maya',7,'Saving this list for my opening week. Thank you, Arif.'),
        (14,'arif',7,'Please film the bread coming out. That is your home page video.'),
        (14,'noah',7,'Turning the trays is the right fix. A new gasket helps too.'),
        (15,'noah',6,'We test every building from before 1978. It takes five minutes.'),
        (16,'imani',6,'The story about a bad day is a wonderful question. I will borrow it.'),
        (17,'maya',6,'I am keeping my old counter as well. The top is all people see.'),
        (18,'noah',5,'Add the napkins and the bag. Everyone forgets the bag.'),
        (18,'arif',5,'Raise it early. Changing a price after opening is much harder.'),
        (19,'imani',5,'We learned this the hard way with a compressor in the next room.'),
        (19,'maya',4,'The fridge trick is brilliant. I would never have noticed the hum.'),
        (20,'imani',4,'Test the line at the door. The first ten minutes decide everything.'),
        (20,'noah',4,'Test the back door with a full delivery while guests are inside.'),
        (21,'imani',4,'Old drawings also show where the pipes used to be. Very useful.'),
        (22,'noah',3,'Ask the electrician for a separate circuit. It will trip otherwise.'),
        (23,'maya',3,'The last page is where all the surprises live. Good advice, Ben.'),
        (24,'imani',2,'That neighbor is your best advertising. Give them the first cup.'),
        (24,'ella',2,'We had one of those too. She still comes in every single day.'),
        (25,'noah',2,'I know that part of Plano well. Send me the address and I will look.'),
        (26,'arif',1,'Nine addresses from forty people is a very good start, Maya.'),
        (26,'ella',1,'Write to them the same day if you can. They still remember the bread.')
    ) AS c(n, handle, days, body) LOOP
        INSERT INTO comments (post_id, author_id, content, created_at)
        SELECT ids[item.n], id, item.body, et_midnight(today - item.days) + interval '14 hours' FROM profiles WHERE username = item.handle;
    END LOOP;
    INSERT INTO comments (post_id, author_id, content, created_at)
    SELECT w.id, p.id, 'Hello everyone, I am ' || p.display_name || '. Good to be here.', et_midnight(today - 12) + interval '9 hours'
    FROM posts w JOIN groups g ON g.id = w.group_id JOIN profiles p ON p.username IN ('arif','maya')
    WHERE w.is_welcome AND g.slug = 'sflbl';

    -- An adjustment, and a report waiting for an admin.
    INSERT INTO point_activities (user_id, action_type, points, description, created_at)
    SELECT id, 'manual_adjustment', 5, 'Helped at the Dallas meetup', et_midnight(today - 2) + interval '18 hours' FROM profiles WHERE username = 'ella';
    INSERT INTO points_admin_log (user_id, admin_id, action, detail, reason, created_at)
    SELECT m.id, a.id, 'adjustment', '+5 points', 'Helped at the Dallas meetup', et_midnight(today - 2) + interval '18 hours'
    FROM profiles m, profiles a WHERE m.username = 'ella' AND a.username = 'sara';
    INSERT INTO point_reports (user_id, message, created_at)
    SELECT id, 'I wrote two comments on Saturday and only see points for one of them.', now() - interval '5 hours' FROM profiles WHERE username = 'ben';

    -- What the scheduled jobs would have done by now.
    PERFORM close_finished_weeks();
    PERFORM run_week_one_checks();
    UPDATE notifications SET is_read = true, created_at = now() - interval '1 day' WHERE type IN ('new_comment','comment_reply');
END $$;

-- P4 (astra). Business listings: Arif, Noah, Imani, Sara and Leo have the full
-- profile; Ella is two days and a few points away; Maya and Ben are buyers.
-- Numbers use the 555-01xx range and addresses example.test, which reach nobody.
DO $$
DECLARE entry record; member uuid; admin uuid;
BEGIN
    SELECT id INTO admin FROM profiles WHERE username='sara';
    -- Unlocked before the fortnight above, so the boards need no invented points.
    INSERT INTO full_profile_unlocks(user_id,full_profile_unlocked_at)
    SELECT id,now()-interval '6 days' FROM profiles WHERE username IN ('arif','noah','imani') ON CONFLICT DO NOTHING;
    PERFORM award_achievement(id,'full_profile_unlocked') FROM profiles WHERE username IN ('arif','noah','imani');
    UPDATE profiles SET approved_at=now()-interval '30 days' WHERE username='sara';
    UPDATE profiles SET approved_at=now()-interval '5 days' WHERE username='ella';
    UPDATE profiles SET invited_by=admin,invited_at=now()-interval '3 days',
        approved_at=now()-interval '3 days',welcome_completed_at=now()-interval '3 days' WHERE username='leo';
    FOR entry IN SELECT * FROM (VALUES
        ('arif','both','sflbl','Videographer','Miami','Short films that bring people into local cafés and shops.',ARRAY['Fort Lauderdale','Hollywood'],
            'I film local businesses while they work, usually before opening time. You get one two-minute film and six short clips for social media, ready in a week.'),
        ('noah','offer','dfwbl','Builder','Fort Worth','Small shops built on time, from the slab to the sign.',ARRAY['Dallas','Arlington'],
            'Twelve years building shops under 3,000 square feet. I walk the site with you before I give a price.'),
        ('imani','offer','mibl','Contractor','Detroit','Careful repairs for historic homes.',ARRAY['Ann Arbor'],
            'I restore floors, plaster and windows in homes from the 1900s to the 1940s.'),
        ('sara','offer','esmg','CRM','United States','I help small teams keep every lead in one place.',ARRAY['Canada'],
            'I set up a simple CRM, move your contacts into it, and train your team in two calls.'),
        ('leo','both','esmg','Sales','Worldwide','Sales scripts your team will actually use.',ARRAY[]::text[],
            'I listen to your calls, then write a short script with your team.'),
        ('ella','both','dfwbl','Content Creator','Dallas','Daily posts and photos for coffee shops.',ARRAY[]::text[],NULL),
        ('maya','find','sflbl',NULL,'Miami','Looking for a film for my café opening.',ARRAY[]::text[],NULL),
        ('ben','find','mibl',NULL,'Detroit','Looking for help renovating a duplex.',ARRAY[]::text[],NULL)
    ) AS listing(handle,intent,slug,trade,area,headline,more,bio) LOOP
        SELECT id INTO member FROM profiles WHERE username=entry.handle;
        UPDATE business_profiles SET intent=entry.intent,headline=entry.headline,bio=entry.bio,listing_saved_at=now(),
            trade_id=(SELECT id FROM trades WHERE name=entry.trade AND scope=CASE WHEN entry.slug='esmg' THEN 'esmg' ELSE 'regional' END),
            market_id=(SELECT m.id FROM markets m JOIN groups g ON g.id=m.group_id WHERE g.slug=entry.slug AND m.name=entry.area)
        WHERE user_id=member;
        INSERT INTO business_areas(user_id,market_id,position)
        SELECT member,m.id,array_position(entry.more,m.name) FROM markets m JOIN groups g ON g.id=m.group_id
        WHERE g.slug=entry.slug AND m.name=ANY(entry.more);
    END LOOP;

    UPDATE business_profiles SET social_links='{"instagram":"https://www.instagram.com/example","youtube":"https://www.youtube.com/@example"}'
        WHERE user_id=(SELECT id FROM profiles WHERE username='arif');
    UPDATE business_profiles SET website='https://example.com' WHERE user_id IN (SELECT id FROM profiles WHERE username IN ('arif','sara'));
    INSERT INTO contact_methods(user_id,phone,email,whatsapp)
    SELECT p.id,x.phone,x.handle||'@example.test',x.whatsapp
    FROM (VALUES ('arif','(305) 555-0134','+13055550134'),('noah','(817) 555-0162',NULL),('imani','(313) 555-0119','+13135550119'),
        ('sara',NULL,NULL)) AS x(handle,phone,whatsapp) JOIN profiles p ON p.username=x.handle;

    INSERT INTO trade_badges(group_id,trade_id,user_id,assigned_by)
    SELECT g.id,t.id,p.id,admin FROM (VALUES ('arif','sflbl','Videographer'),('imani','mibl','Contractor')) AS x(handle,slug,trade)
    JOIN profiles p ON p.username=x.handle JOIN groups g ON g.slug=x.slug JOIN trades t ON t.name=x.trade AND t.scope='regional';
    INSERT INTO member_verifications(user_id,verified_by) SELECT id,admin FROM profiles WHERE username='noah';

    -- The first section stores Roost's bio, which members can no longer show.
    UPDATE profiles SET bio=NULL WHERE bio IS NOT NULL;
    PERFORM unlock_full_profiles();
END $$;

-- P7 (astra). Service requests in four states, and two more providers, so a
-- request has someone to open to after its first 24 hours: Rosa films in Miami
-- like Arif, Omar is a contractor in Detroit like Imani. Both joined two days
-- ago, so they have the basic listing only and no first-week check yet.
DO $$
DECLARE person record; uid uuid; made uuid; admin uuid;
BEGIN
    SELECT id INTO admin FROM profiles WHERE username='sara';
    FOR person IN SELECT * FROM (VALUES
        ('rosa','Rosa Diaz','sflbl','Videographer','Miami','Quick, friendly videos for restaurants and salons.','(305) 555-0177'),
        ('omar','Omar Haddad','mibl','Contractor','Detroit','Kitchens, bathrooms and small repairs in Detroit.','(313) 555-0148')
    ) AS people(handle,full_name,slug,trade,area,headline,phone) LOOP
        uid := gen_random_uuid();
        INSERT INTO auth.users (id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,
            raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
        VALUES (uid,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',person.handle||'@example.test',
            extensions.crypt('PowerBaseDemo1!',extensions.gen_salt('bf')),now(),
            '{"provider":"email","providers":["email"]}',jsonb_build_object('username',person.handle,'display_name',person.full_name),
            now(),now(),'','','','');
        INSERT INTO auth.identities (provider_id,user_id,identity_data,provider,created_at,updated_at)
        VALUES (uid::text,uid,jsonb_build_object('sub',uid,'email',person.handle||'@example.test','email_verified',true),'email',now(),now());
        UPDATE profiles SET member_status='approved' WHERE id=uid;
        UPDATE profiles SET approved_at=now()-interval '2 days' WHERE id=uid;
        INSERT INTO group_members(group_id,user_id) SELECT id,uid FROM groups WHERE slug=person.slug;
        UPDATE business_profiles SET intent='offer',headline=person.headline,listing_saved_at=now(),
            trade_id=(SELECT id FROM trades WHERE name=person.trade AND scope='regional'),
            market_id=(SELECT m.id FROM markets m JOIN groups g ON g.id=m.group_id WHERE g.slug=person.slug AND m.name=person.area)
        WHERE user_id=uid;
        INSERT INTO contact_methods(user_id,phone,email) VALUES(uid,person.phone,person.handle||'@example.test');
    END LOOP;

    -- 1. Maya's request is with Arif, alone, for another 21 hours.
    INSERT INTO service_requests(buyer_id,group_id,trade_id,market_id,details,badge_holder_id,created_at,opens_at,closes_at)
    SELECT b.id,g.id,t.id,m.id,'I open a twelve-seat café in Little Havana in ten days. I need one short film for the website and a few clips of the first morning.',
        h.id,now()-interval '3 hours',now()+interval '21 hours',now()-interval '3 hours'+interval '14 days'
    FROM profiles b,profiles h,groups g,trades t,markets m
    WHERE b.username='maya' AND h.username='arif' AND g.slug='sflbl' AND t.name='Videographer' AND m.group_id=g.id AND m.name='Miami'
    RETURNING id INTO made;
    PERFORM notify_request((SELECT id FROM profiles WHERE username='arif'),'request_routed',made,'A new request for you','Only you see it for the first 24 hours.');
    UPDATE notifications SET created_at=now()-interval '3 hours' WHERE type='request_routed';

    -- 2. Ben's request had its day with Imani and is open. Two are interested.
    INSERT INTO service_requests(buyer_id,group_id,trade_id,market_id,details,badge_holder_id,created_at,opens_at,closes_at,announced_at,first_interest_at)
    SELECT b.id,g.id,t.id,m.id,'Two bathrooms in a 1920s duplex need new floors and plumbing. I would like to start in January and keep the old tile where we can.',
        h.id,now()-interval '2 days',now()-interval '1 day',now()+interval '12 days',now()-interval '1 day',now()-interval '46 hours'
    FROM profiles b,profiles h,groups g,trades t,markets m
    WHERE b.username='ben' AND h.username='imani' AND g.slug='mibl' AND t.name='Contractor' AND m.group_id=g.id AND m.name='Detroit'
    RETURNING id INTO made;
    INSERT INTO request_interests(request_id,provider_id,note,created_at)
    SELECT made,p.id,x.note,now()-x.ago FROM (VALUES
        ('imani','I have restored three duplexes on that street. I can walk through it with you on Saturday.',interval '46 hours'),
        ('omar','I do bathrooms every month and I am free from January 6. Happy to give you a price per room.',interval '20 hours')
    ) AS x(handle,note,ago) JOIN profiles p ON p.username=x.handle;
    PERFORM notify_request(b.id,'request_interest',made,p.display_name||' is interested','Read the note and choose who to contact.')
        FROM profiles b,profiles p WHERE b.username='ben' AND p.username IN ('imani','omar');

    -- 3. Ella's request opened at once, because nobody holds the Builder badge.
    -- Sara recommends Noah, and the day 3 question is waiting.
    INSERT INTO service_requests(buyer_id,group_id,trade_id,market_id,details,created_at,opens_at,closes_at)
    SELECT b.id,g.id,t.id,m.id,'I am turning a small office into my second coffee bar. I need a counter, a sink and someone who knows the permits.',
        now()-interval '74 hours',now()-interval '74 hours',now()-interval '74 hours'+interval '14 days'
    FROM profiles b,groups g,trades t,markets m
    WHERE b.username='ella' AND g.slug='dfwbl' AND t.name='Builder' AND m.group_id=g.id AND m.name='Dallas'
    RETURNING id INTO made;
    INSERT INTO request_recommendations(request_id,member_id,admin_id,created_at)
    SELECT made,id,admin,now()-interval '2 days' FROM profiles WHERE username='noah';

    -- 4. Leo's request is closed: Leo talked to Sara.
    INSERT INTO service_requests(buyer_id,group_id,trade_id,market_id,details,status,created_at,opens_at,closes_at,announced_at,
        first_interest_at,connected_at,connected_with,closed_at,close_reason)
    SELECT b.id,g.id,t.id,m.id,'Our leads live in three spreadsheets. I want one simple place for them and an hour of training for the team.',
        'closed',now()-interval '10 days',now()-interval '10 days',now()+interval '4 days',now()-interval '10 days',
        now()-interval '9 days',now()-interval '7 days',admin,now()-interval '6 days','connected'
    FROM profiles b,groups g,trades t,markets m
    WHERE b.username='leo' AND g.slug='esmg' AND t.name='CRM' AND m.group_id=g.id AND m.name='United States'
    RETURNING id INTO made;
    INSERT INTO request_interests(request_id,provider_id,note,created_at)
    VALUES(made,admin,'I set this up for small teams. Two calls are usually enough.',now()-interval '9 days');
    INSERT INTO request_followups(request_id,day,asked_at,answer,provider_id,answered_at)
    VALUES(made,3,now()-interval '7 days','yes',admin,now()-interval '7 days');

    -- What the scheduled job would have done by now.
    PERFORM run_request_jobs();
END $$;

-- P6 (opus). The fortnight above was played long ago, so nothing waits, except two
-- things to try: Leo's full profile opened while he was away, and last week's results
-- wait for everyone's first visit.
DELETE FROM reward_inbox WHERE NOT (key='full_profile_unlocked' AND user_id=(SELECT id FROM profiles WHERE username='leo'));

-- P9 (opus). For the weekly numbers: the days members had PowerBase open (the days
-- they posted or commented, and today), and what Sara spent on admin work.
INSERT INTO member_visits (user_id, day)
SELECT DISTINCT author_id, et_day(created_at) FROM (SELECT author_id, created_at FROM posts UNION ALL SELECT author_id, created_at FROM comments) x
WHERE created_at > now() - interval '30 days' ON CONFLICT DO NOTHING;
INSERT INTO admin_minutes (user_id, day, minutes, last_at)
SELECT p.id, d.day, d.minutes, now() - interval '1 day' FROM profiles p, (VALUES
    (et_day(now()) - 13, 34), (et_day(now()) - 11, 21), (et_day(now()) - 9, 48), (et_day(now()) - 6, 17), (et_day(now()) - 4, 26), (et_day(now()) - 2, 12)
) AS d(day, minutes) WHERE p.username = 'sara';

-- P8 (astra). Reports in every state, a hidden comment, a warning, an
-- announcement and an alert of each kind for Maya. Comments here are shorter than
-- 20 characters, so nobody's points or streak changes. Blocked words come with
-- the migration.
DO $$
DECLARE ids jsonb; made uuid; said uuid; room uuid; day interval := interval '1 day';
BEGIN
    SELECT jsonb_object_agg(username, id) INTO ids FROM profiles;
    -- Act as one member at a time, as the app does.
    CREATE FUNCTION pg_temp.act(who jsonb) RETURNS void LANGUAGE sql AS $f$ SELECT set_config('request.jwt.claim.sub', coalesce(who #>> '{}', ''), true) $f$;

    -- 1. Omar advertised under Ben's post. Ben reported it, Sara hid it and warned him.
    SELECT id INTO made FROM posts WHERE title = 'Hello from Lansing';
    INSERT INTO comments (post_id, author_id, content) VALUES (made, (ids ->> 'omar')::uuid, 'Cheap work, call me') RETURNING id INTO said;
    PERFORM pg_temp.act(ids -> 'ben');
    PERFORM report_item('comment', said, 'spam', 'He writes this under every post.');
    PERFORM pg_temp.act(ids -> 'sara');
    PERFORM moderate_item('comment', said, 'hide', 'An advertisement under someone else''s post');
    PERFORM moderate_item('comment', said, 'warn', 'Please answer the post first. Advertising in comments is not allowed.');

    -- 2. Open: a post with two reports, and a chat message.
    SELECT id INTO made FROM posts WHERE title = 'Permit times right now';
    PERFORM pg_temp.act(ids -> 'ella');
    PERFORM report_item('post', made, 'other', 'Fort Worth changed this in November. Five weeks is not right any more.');
    PERFORM pg_temp.act(ids -> 'ben');
    PERFORM report_item('post', made, 'spam');
    PERFORM pg_temp.act(NULL);
    INSERT INTO messages (sender_id, recipient_id, content, is_read, created_at) VALUES
        ((ids ->> 'omar')::uuid, (ids ->> 'ben')::uuid, 'I can start on Monday.', true, now() - interval '55 minutes'),
        ((ids ->> 'ben')::uuid, (ids ->> 'omar')::uuid, 'Can you send me a contract first?', true, now() - interval '50 minutes');
    INSERT INTO messages (sender_id, recipient_id, content, is_read, created_at) VALUES
        ((ids ->> 'omar')::uuid, (ids ->> 'ben')::uuid, 'Pay half today in cash and we can skip the contract.', true, now() - interval '45 minutes') RETURNING id INTO said;
    PERFORM pg_temp.act(ids -> 'ben');
    PERFORM report_item('message', said, 'scam', 'This does not feel right.');

    -- 3. Dismissed: a report that was not about a rule.
    PERFORM pg_temp.act(ids -> 'rosa');
    PERFORM report_item('member', (ids ->> 'arif')::uuid, 'other', 'He films in the same area as I do.');
    PERFORM pg_temp.act(ids -> 'sara');
    PERFORM moderate_item('member', (ids ->> 'arif')::uuid, 'dismiss', 'Two members may offer the same service');
    PERFORM pg_temp.act(NULL);

    -- 4. An announcement for everyone.
    INSERT INTO announcements (title, content, type, scope, created_by, created_at)
    VALUES ('Holiday hours', 'New members may wait a day longer for approval until January 2.', 'info', 'global', (ids ->> 'sara')::uuid, now() - interval '4 hours');

    -- 5. Maya's alerts. The ones other members cause are written by the real triggers.
    SELECT id INTO made FROM posts WHERE title = 'One week of numbers';
    INSERT INTO comments (post_id, author_id, content) VALUES (made, (ids ->> 'rosa')::uuid, 'Lovely numbers!') RETURNING id INTO said;
    INSERT INTO comments (post_id, author_id, content) VALUES (made, (ids ->> 'maya')::uuid, 'Thank you!') RETURNING id INTO said;
    INSERT INTO comments (post_id, author_id, content, parent_comment_id) VALUES (made, (ids ->> 'ella')::uuid, 'Well deserved.', said);
    SELECT id INTO room FROM posts WHERE title = 'A morning in Miami';
    INSERT INTO comments (post_id, author_id, content) VALUES (room, (ids ->> 'rosa')::uuid, '@maya see this');
    INSERT INTO reactions (user_id, reactable_type, reactable_id, reaction_type) VALUES ((ids ->> 'noah')::uuid, 'post', made, 'clap');
    INSERT INTO follows (follower_id, following_id) VALUES ((ids ->> 'rosa')::uuid, (ids ->> 'maya')::uuid) ON CONFLICT DO NOTHING;
    SELECT id INTO made FROM service_requests WHERE buyer_id = (ids ->> 'maya')::uuid ORDER BY created_at DESC LIMIT 1;
    INSERT INTO notifications (user_id, type, title, message, link, is_read, created_at) SELECT (ids ->> 'maya')::uuid, x.* FROM (VALUES
        ('event_reminder'::notification_type, 'Starting soon: Welcome call', 'Yesterday at 6:00 PM ET. Online', '/calendar', true, now() - day),
        ('streak_reminder', 'Your 8-day streak ends tonight', 'Post before midnight Eastern to keep it.', '/?compose=1', true, now() - 2 * day),
        ('points_report', 'An answer about your points', 'Your Saturday comment was under your own post, so it earned nothing.', '/me', true, now() - 3 * day),
        ('request_interest', 'Arif Khan is interested', 'Videographer in Miami. Read the note and choose who to contact.', '/requests/' || made, true, now() - 4 * day),
        ('request_recommendation', 'Sara Ali recommends Arif Khan', 'Videographer in Miami. Open it to see how to reach them.', '/requests/' || made, true, now() - 4 * day),
        ('request_follow_up', 'Have you talked to anyone?', 'Videographer in Miami. One tap to answer.', '/requests/' || made, true, now() - 5 * day),
        ('application_decision', 'Welcome to PowerBase', NULL, '/', true, now() - 14 * day)
    ) AS x(type, title, message, link, is_read, created_at);
    UPDATE notifications SET actor_id = (ids ->> 'arif')::uuid WHERE user_id = (ids ->> 'maya')::uuid AND type IN ('request_interest', 'request_recommendation') AND actor_id IS NULL;

    -- Demo alerts are not emailed when the server starts.
    UPDATE notifications SET email_pending = false WHERE email_pending;
END $$;
