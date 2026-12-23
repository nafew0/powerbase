-- Photos in posts: who may attach what. Rolls back.
BEGIN;
DO $$
DECLARE a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); s uuid; m uuid; his uuid; mine uuid; other uuid; pic uuid; k text; n integer;
BEGIN
    INSERT INTO auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    SELECT id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', id || '@example.test', now(), '{}', '{}', now(), now() FROM unnest(ARRAY[a, b]) AS t(id);
    UPDATE profiles SET member_status = 'approved' WHERE id IN (a, b);
    SELECT id INTO s FROM groups WHERE slug = 'sflbl'; SELECT id INTO m FROM groups WHERE slug = 'mibl';
    INSERT INTO group_members (group_id, user_id) VALUES (s, a), (s, b) ON CONFLICT DO NOTHING;
    INSERT INTO posts (group_id, author_id, content) VALUES (s, b, 'his') RETURNING id INTO his;
    k := 'users/' || a || '/groups/' || s || '/posts/';

    PERFORM set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated', 'aal', 'aal1')::text, true);
    SET LOCAL ROLE authenticated;

    -- 1. One call makes the post and its photos
    mine := create_post(s, '  A title ', '<p>Hello</p>', jsonb_build_array(jsonb_build_object('key', k || '1.jpg'), jsonb_build_object('key', k || '2.jpg')));
    ASSERT (SELECT title = 'A title' FROM posts WHERE id = mine) AND (SELECT count(*) = 2 FROM assets WHERE post_id = mine), 'post with photos';
    ASSERT (SELECT array_agg(right(i.x->>'url', 5) ORDER BY i.pos) = ARRAY['1.jpg', '2.jpg'] FROM feed_page(p_post => mine) f, jsonb_array_elements(f.images) WITH ORDINALITY AS i(x, pos)), 'photos keep their order';

    -- 2. A bad photo leaves no post behind
    SELECT count(*) INTO n FROM posts WHERE author_id = a;
    BEGIN PERFORM create_post(s, null, 'x', jsonb_build_array(jsonb_build_object('key', 'users/' || b || '/groups/' || s || '/posts/9.jpg'))); ASSERT false, 'someone else''s file';
    EXCEPTION WHEN raise_exception THEN NULL; END;
    BEGIN PERFORM create_post(s, null, 'x', (SELECT jsonb_agg(jsonb_build_object('key', k || g || '.jpg')) FROM generate_series(1, 5) g)); ASSERT false, 'five photos';
    EXCEPTION WHEN raise_exception THEN NULL; END;
    ASSERT (SELECT count(*) = n FROM posts WHERE author_id = a), 'all or nothing';

    -- 3. Only in leagues I joined
    BEGIN PERFORM create_post(m, null, 'x'); ASSERT false, 'league not joined';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;

    -- 4. No photos on someone else's post
    BEGIN INSERT INTO assets (filename, file_url, storage_key, asset_type, uploaded_by, post_id) VALUES ('z', 'private:' || k || 'z.jpg', k || 'z.jpg', 'image', a, his); ASSERT false, 'attach to another post';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;

    -- 5. The web's way: upload, then link once to my own post
    INSERT INTO assets (filename, file_url, storage_key, asset_type, uploaded_by) VALUES ('w', 'private:' || k || 'w.jpg', k || 'w.jpg', 'image', a) RETURNING id INTO pic;
    BEGIN UPDATE assets SET post_id = his WHERE id = pic; ASSERT false, 'link to another post';
    EXCEPTION WHEN raise_exception THEN NULL; END;
    UPDATE assets SET post_id = mine WHERE id = pic;
    ASSERT (SELECT post_id = mine FROM assets WHERE id = pic), 'link to my post';

    -- 6. A linked photo cannot move, and its file cannot change
    other := create_post(s, null, 'second');
    BEGIN UPDATE assets SET post_id = other WHERE id = pic; ASSERT false, 'move a photo';
    EXCEPTION WHEN raise_exception THEN NULL; END;
    BEGIN UPDATE assets SET file_url = 'private:q' WHERE id = pic; ASSERT false, 'change a file';
    EXCEPTION WHEN raise_exception THEN NULL; END;
    RESET ROLE;
    RAISE NOTICE 'post_photos: 6 checks passed';
END $$;
ROLLBACK;
