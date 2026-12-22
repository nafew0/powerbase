-- For the mobile app's feed (docs/MOBILE_PLAN.md §6, B3). One stable call
-- instead of four, so installed versions keep working when tables change.

-- 1. Comments follow the same rule as the post they belong to. Before, a
-- member could read any open league's posts but saw their comments only after
-- joining that league, so those posts looked unanswered.
DROP POLICY IF EXISTS "Comments viewable based on post visibility" ON public.comments;
CREATE POLICY "Comments viewable based on post visibility" ON public.comments FOR SELECT USING (
    post_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM posts p WHERE p.id = comments.post_id
        AND (p.group_id IS NULL OR can_access_group(auth.uid(), p.group_id) OR is_platform_admin(auth.uid())))
);

-- 2. Nobody can comment on a post they cannot read. The posts table's own
-- rules apply inside this check.
CREATE POLICY "Comment only on readable posts" ON public.comments AS RESTRICTIVE FOR INSERT TO authenticated
    WITH CHECK (post_id IS NULL OR EXISTS (SELECT 1 FROM posts p WHERE p.id = comments.post_id));

-- 3. A page of the feed, one league's feed, one author's posts, or one post.
-- SECURITY INVOKER: the caller's own access rules decide what comes back.
CREATE FUNCTION public.feed_page(
    p_group uuid DEFAULT NULL, p_author uuid DEFAULT NULL, p_post uuid DEFAULT NULL,
    p_before timestamptz DEFAULT NULL, p_before_id uuid DEFAULT NULL, p_limit integer DEFAULT 15
) RETURNS TABLE (
    id uuid, title text, content text, created_at timestamptz, is_pinned boolean, is_edited boolean,
    author jsonb, league jsonb, comment_count integer, reactions jsonb, my_reaction text, images jsonb
) LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public, pg_temp AS $$
    WITH readable AS (
        SELECT p.*, g.name AS group_name, g.slug AS group_slug, g.kind AS group_kind
        FROM posts p JOIN groups g ON g.id = p.group_id
        WHERE (p_post IS NULL OR p.id = p_post)
          AND (p_author IS NULL OR p.author_id = p_author)
          -- Classroom discussions stay in their classroom.
          AND (CASE WHEN p_group IS NOT NULL THEN p.group_id = p_group ELSE p_post IS NOT NULL OR g.kind = 'league' END)
    ), pinned AS (
        -- Pinned posts lead the first page and never repeat further down.
        SELECT * FROM readable WHERE COALESCE(is_pinned, false) AND p_before IS NULL AND p_post IS NULL AND p_author IS NULL
        ORDER BY created_at DESC, id DESC LIMIT 5
    ), recent AS (
        SELECT * FROM readable
        WHERE (p_post IS NOT NULL OR p_author IS NOT NULL OR NOT COALESCE(is_pinned, false))
          AND (p_before IS NULL OR (created_at, id) < (p_before, COALESCE(p_before_id, '00000000-0000-0000-0000-000000000000'::uuid)))
        ORDER BY created_at DESC, id DESC LIMIT LEAST(GREATEST(COALESCE(p_limit, 15), 1), 50)
    ), page AS (SELECT * FROM pinned UNION ALL SELECT * FROM recent)
    SELECT p.id, p.title, p.content, p.created_at, COALESCE(p.is_pinned, false), COALESCE(p.is_edited, false),
        jsonb_build_object('id', a.id, 'username', a.username, 'name', a.display_name, 'avatar_url', a.avatar_url, 'role', a.role),
        jsonb_build_object('id', p.group_id, 'name', p.group_name, 'slug', p.group_slug, 'kind', p.group_kind),
        (SELECT count(*)::integer FROM comments c WHERE c.post_id = p.id),
        COALESCE((SELECT jsonb_object_agg(r.reaction_type, r.n) FROM (
            SELECT reaction_type, count(*) AS n FROM reactions
            WHERE reactable_type = 'post' AND reactable_id = p.id GROUP BY reaction_type) r), '{}'::jsonb),
        (SELECT reaction_type::text FROM reactions
            WHERE reactable_type = 'post' AND reactable_id = p.id AND user_id = auth.uid() LIMIT 1),
        COALESCE((SELECT jsonb_agg(jsonb_build_object('id', s.id, 'url', s.file_url) ORDER BY s.created_at, s.id)
            FROM assets s WHERE s.post_id = p.id AND s.asset_type = 'image'), '[]'::jsonb)
    FROM page p JOIN profiles a ON a.id = p.author_id
    ORDER BY (COALESCE(p.is_pinned, false) AND p_author IS NULL AND p_post IS NULL) DESC, p.created_at DESC, p.id DESC
$$;
REVOKE ALL ON FUNCTION public.feed_page(uuid, uuid, uuid, timestamptz, uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.feed_page(uuid, uuid, uuid, timestamptz, uuid, integer) TO authenticated;
