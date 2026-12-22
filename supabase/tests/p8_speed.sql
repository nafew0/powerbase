-- P8: the feed stays fast with 2,000 posts and 10,000 comments. Run after a
-- local reset. The limits are ten times what it takes on a quiet Mac, so a busy
-- one passes and the old rule (520 ms for one page) does not.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT no_plan();
SET LOCAL session_replication_role = replica;
INSERT INTO posts (group_id, author_id, title, content, created_at)
SELECT (SELECT id FROM groups WHERE slug = (ARRAY['esmg','sflbl','dfwbl','mibl','sales-basics'])[1 + n % 5]),
    (SELECT id FROM profiles WHERE username = (ARRAY['arif','noah','ella','imani','ben','sara','leo','rosa','omar'])[1 + n % 9]),
    'Post ' || n, repeat('Some ordinary text about a shop. ', 12), now() - make_interval(mins => n) FROM generate_series(1, 2000) n;
INSERT INTO comments (post_id, author_id, content)
SELECT p.id, (SELECT id FROM profiles WHERE username = (ARRAY['arif','noah','ella','imani','ben'])[1 + k]), 'A comment with a few words in it.' FROM (SELECT id FROM posts WHERE title LIKE 'Post %') p, generate_series(0, 4) k;
INSERT INTO reactions (user_id, reactable_type, reactable_id, reaction_type)
SELECT (SELECT id FROM profiles WHERE username = (ARRAY['arif','noah'])[1 + k]), 'post', p.id, 'like' FROM (SELECT id FROM posts WHERE title LIKE 'Post %') p, generate_series(0, 1) k;
-- One blocked member and one hidden post, so the new rules have work to do.
INSERT INTO member_blocks (blocker_id, blocked_id) SELECT a.id, b.id FROM profiles a, profiles b WHERE a.username = 'maya' AND b.username = 'omar';
UPDATE posts SET hidden_at = now() WHERE title = 'Post 1';
SET LOCAL session_replication_role = origin;
ANALYZE posts; ANALYZE comments; ANALYZE reactions;
SELECT set_config('request.jwt.claim.sub', id::text, true) FROM profiles WHERE username = 'maya';
-- The best of three, so one hiccup of the machine does not fail the test.
CREATE FUNCTION pg_temp.ms(p_sql text) RETURNS numeric LANGUAGE plpgsql AS $$
DECLARE started timestamptz; best numeric := 1e9;
BEGIN
    FOR i IN 1..3 LOOP
        started := clock_timestamp();
        EXECUTE p_sql;
        best := least(best, extract(epoch FROM clock_timestamp() - started) * 1000);
    END LOOP;
    RETURN round(best, 1);
END $$;
CREATE FUNCTION pg_temp.fast(p_name text, p_limit numeric, p_sql text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE took numeric := pg_temp.ms(p_sql);
BEGIN RETURN ok(took < p_limit, format('%s: %s ms, limit %s', p_name, took, p_limit)); END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.fast('feed_page()', 200, 'SELECT * FROM feed_page()');
SELECT pg_temp.fast('feed_page(), a later page', 200, 'SELECT * FROM feed_page(NULL, NULL, NULL, now() - interval ''12 hours'')');
SELECT pg_temp.fast('the web feed', 100, 'SELECT p.*, a.username, g.name FROM posts p JOIN groups g ON g.id = p.group_id AND g.kind = ''league'' LEFT JOIN profiles a ON a.id = p.author_id ORDER BY p.is_pinned DESC, p.created_at DESC LIMIT 11');
SELECT pg_temp.fast('comments of ten posts', 100, 'SELECT * FROM comments WHERE post_id IN (SELECT id FROM posts ORDER BY created_at DESC LIMIT 10)');
SELECT pg_temp.fast('reactions of ten posts', 100, 'SELECT * FROM reactions WHERE reactable_type = ''post'' AND reactable_id IN (SELECT id FROM posts ORDER BY created_at DESC LIMIT 10)');
SELECT pg_temp.fast('photos of ten posts', 100, 'SELECT * FROM assets WHERE post_id IN (SELECT id FROM posts ORDER BY created_at DESC LIMIT 10)');
SELECT pg_temp.fast('counting every post', 100, 'SELECT count(*) FROM posts');
SELECT pg_temp.fast('counting every comment', 200, 'SELECT count(*) FROM comments');
SELECT is((SELECT count(*) FROM posts WHERE title = 'Post 1' OR author_id = (SELECT id FROM profiles WHERE username = 'omar')), 0::bigint, 'with the hidden post and the blocked member left out');
RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
