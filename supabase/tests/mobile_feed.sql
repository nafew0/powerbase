-- The mobile feed: order, paging, access and comment visibility. Rolls back.
BEGIN;
DO $$
DECLARE
    maya uuid := gen_random_uuid(); ben uuid := gen_random_uuid(); pend uuid := gen_random_uuid();
    s uuid; m uuid; room uuid; old_post uuid; new_post uuid; pin_post uuid; far_post uuid; class_post uuid;
    ids uuid[]; last_row record; r record; n integer;
BEGIN
    INSERT INTO auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    SELECT id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', id || '@example.test', now(), '{}', '{}', now(), now()
    FROM unnest(ARRAY[maya, ben, pend]) AS t(id);
    UPDATE profiles SET member_status = 'approved' WHERE id IN (maya, ben);
    SELECT id INTO s FROM groups WHERE slug = 'sflbl';
    SELECT id INTO m FROM groups WHERE slug = 'mibl';
    INSERT INTO groups (slug, name, kind, is_private) VALUES ('t-room', 'Private room', 'classroom', true) RETURNING id INTO room;
    INSERT INTO group_members (group_id, user_id) VALUES (s, maya), (m, ben), (room, ben) ON CONFLICT DO NOTHING;
    -- Far in the future, so other local posts never come first.
    INSERT INTO posts (group_id, author_id, content, created_at) VALUES (s, maya, 'old', '2099-01-01') RETURNING id INTO old_post;
    INSERT INTO posts (group_id, author_id, content, created_at) VALUES (s, maya, 'new', '2099-01-03') RETURNING id INTO new_post;
    INSERT INTO posts (group_id, author_id, content, created_at, is_pinned) VALUES (s, ben, 'pinned', '2099-01-02', true) RETURNING id INTO pin_post;
    INSERT INTO posts (group_id, author_id, content, created_at) VALUES (m, ben, 'far', '2099-01-04') RETURNING id INTO far_post;
    INSERT INTO posts (group_id, author_id, content, created_at) VALUES (room, ben, 'class', '2099-01-05') RETURNING id INTO class_post;
    INSERT INTO comments (post_id, author_id, content) VALUES (far_post, ben, 'Anyone else in Detroit?'), (class_post, ben, 'Private answer');
    INSERT INTO reactions (reactable_type, reactable_id, user_id, reaction_type) VALUES ('post', far_post, maya, 'fire'), ('post', far_post, ben, 'like');
    INSERT INTO assets (filename, file_url, asset_type, uploaded_by, post_id) VALUES ('a.jpg', 'private:users/x/a.jpg', 'image', ben, far_post);

    PERFORM set_config('request.jwt.claims', json_build_object('sub', maya, 'role', 'authenticated', 'aal', 'aal1')::text, true);
    SET LOCAL ROLE authenticated;

    -- 1. Pinned first, then newest; classrooms stay out
    SELECT array_agg(id) INTO ids FROM (SELECT id FROM feed_page(p_limit => 3)) f;
    ASSERT ids @> ARRAY[pin_post, far_post, new_post, old_post] AND NOT ids @> ARRAY[class_post], 'home feed content';
    ASSERT array_position(ids, pin_post) < array_position(ids, far_post) AND array_position(ids, far_post) < array_position(ids, new_post), 'home feed order';

    -- 2. A league's feed holds only that league
    ASSERT (SELECT count(*) = 0 FROM feed_page(p_group => s) WHERE (league->>'slug') <> 'sflbl'), 'league filter';

    -- 3. The next page starts after the last row and does not repeat the pin
    SELECT * INTO last_row FROM feed_page(p_group => s, p_limit => 1) f WHERE NOT f.is_pinned;
    SELECT array_agg(id) INTO ids FROM feed_page(p_group => s, p_before => last_row.created_at, p_before_id => last_row.id);
    ASSERT ids[1] = old_post AND NOT ids @> ARRAY[pin_post] AND NOT ids @> ARRAY[new_post], 'paging';

    -- 4. Counts, my reaction and photos, for a league I have not joined
    SELECT * INTO r FROM feed_page(p_post => far_post);
    ASSERT r.comment_count = 1 AND r.my_reaction = 'fire' AND (r.reactions->>'like')::int = 1 AND jsonb_array_length(r.images) = 1, 'details of a post';

    -- 5. Its comments are readable too, and I can answer
    ASSERT (SELECT count(*) = 1 FROM comments WHERE post_id = far_post), 'comments of an open league';
    INSERT INTO comments (post_id, author_id, content) VALUES (far_post, maya, 'I lived there for a while.');

    -- 6. A private classroom gives nothing away and takes no comments
    ASSERT (SELECT count(*) = 0 FROM feed_page(p_post => class_post)), 'private post stays private';
    ASSERT (SELECT count(*) = 0 FROM comments WHERE post_id = class_post), 'private comments stay private';
    BEGIN INSERT INTO comments (post_id, author_id, content) VALUES (class_post, maya, 'Hello?'); ASSERT false, 'comment on a hidden post must fail';
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;

    -- 7. The page size is capped
    SELECT count(*) INTO n FROM feed_page(p_limit => 5000); ASSERT n <= 55, 'page size';
    RESET ROLE;

    -- 8. Applicants see nothing
    PERFORM set_config('request.jwt.claims', json_build_object('sub', pend, 'role', 'authenticated', 'aal', 'aal1')::text, true);
    SET LOCAL ROLE authenticated;
    ASSERT (SELECT count(*) = 0 FROM feed_page()), 'applicants see no posts';
    RESET ROLE;
    RAISE NOTICE 'mobile_feed: 8 checks passed';
END $$;
ROLLBACK;
