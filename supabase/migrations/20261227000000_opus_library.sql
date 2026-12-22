-- P9 Library, part 1: guides that admins write, and what members and
-- applicants may read.
--
-- Every write goes through the functions below, which check the admin
-- themselves. The text is HTML from a short list of tags without attributes,
-- so a guide can never carry a script, a style or a picture from elsewhere;
-- the check sits in the table, not in the editor.

-- 1. The only markup a guide may hold.
CREATE FUNCTION public.guide_body_ok(p_body text) RETURNS boolean
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE SET search_path = public, pg_temp AS $$
    SELECT regexp_replace(p_body,
        '</?(p|h2|h3|ul|ol|li|strong|em|blockquote|a)>|<br>|<a href="(https://[^"<>[:space:]]+|/([a-z0-9][^"<>[:space:]]*)?)">',
        '', 'g') !~ '[<>]' AND p_body !~ '<a>'
$$;
-- Is there something to read? For publishing.
CREATE FUNCTION public.guide_word_count(p_body text) RETURNS integer
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE SET search_path = public, pg_temp AS $$
    SELECT count(*)::integer FROM regexp_split_to_table(regexp_replace(p_body, '<[^>]*>|&nbsp;', ' ', 'g'), '[[:space:]]+') AS word WHERE word <> ''
$$;

-- 2. Tables.
CREATE TABLE public.library_guides (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) <= 60),
    title text NOT NULL CHECK (title = btrim(title) AND length(title) BETWEEN 3 AND 80),
    summary text NOT NULL DEFAULT '' CHECK (summary = btrim(summary) AND length(summary) <= 200),
    body text NOT NULL DEFAULT '' CHECK (length(body) <= 60000 AND guide_body_ok(body)),
    -- 200 words a minute, at least one minute.
    minutes integer NOT NULL GENERATED ALWAYS AS (greatest(1, ceil(guide_word_count(body) / 200.0)::integer)) STORED,
    position integer NOT NULL,
    published_at timestamptz,
    -- Applicants may read it while they wait. Set here only, never from a screen.
    while_waiting boolean NOT NULL DEFAULT false,
    version integer NOT NULL DEFAULT 1,
    updated_at timestamptz NOT NULL DEFAULT now(),
    -- The checklist, the waiting page and mark_rules_read() depend on the rules.
    CHECK (slug <> 'rules' OR (published_at IS NOT NULL AND while_waiting))
);
COMMENT ON COLUMN library_guides.version IS 'Goes up with every saved change. A save must name the version it started from.';
-- Every saved text, the current one included, so nothing an admin wrote is lost.
CREATE TABLE public.library_guide_versions (
    guide_id uuid NOT NULL REFERENCES library_guides(id) ON DELETE CASCADE,
    version integer NOT NULL,
    title text NOT NULL,
    summary text NOT NULL,
    body text NOT NULL,
    saved_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
    saved_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (guide_id, version)
);

-- 3. Who reads what.
CREATE FUNCTION public.is_applicant() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT auth.uid() IS NOT NULL AND onboarding_allowed()
        AND EXISTS (SELECT FROM profiles WHERE id = auth.uid() AND member_status = 'pending')
$$;
-- When the caller finished the rules. Applicants cannot read their checklist yet.
CREATE FUNCTION public.rules_read_at() RETURNS timestamptz
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT completed_at FROM checklist_progress WHERE user_id = auth.uid() AND step_key = 'read_rules' AND onboarding_allowed()
$$;
ALTER TABLE library_guides ENABLE ROW LEVEL SECURITY;
ALTER TABLE library_guide_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON library_guides, library_guide_versions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON library_guides, library_guide_versions TO authenticated;
GRANT ALL ON library_guides, library_guide_versions TO service_role;
CREATE POLICY "Members read published guides" ON library_guides FOR SELECT TO authenticated
    USING (published_at IS NOT NULL AND is_session_allowed());
CREATE POLICY "Applicants read the rules and the welcome guide" ON library_guides FOR SELECT TO authenticated
    USING (published_at IS NOT NULL AND while_waiting AND is_applicant());
CREATE POLICY "Admins read every guide" ON library_guides FOR SELECT TO authenticated USING (is_platform_admin(auth.uid()));
CREATE POLICY "Require active MFA-valid session" ON library_guides AS RESTRICTIVE TO authenticated
    USING (is_session_allowed() OR (published_at IS NOT NULL AND while_waiting AND is_applicant()))
    WITH CHECK (is_session_allowed());
CREATE POLICY "Admins read earlier versions" ON library_guide_versions FOR SELECT TO authenticated USING (is_platform_admin(auth.uid()));
CREATE POLICY "Require active MFA-valid session" ON library_guide_versions AS RESTRICTIVE TO authenticated
    USING (is_session_allowed()) WITH CHECK (is_session_allowed());

-- 4. What admins do.
CREATE FUNCTION public.require_admin() RETURNS void
LANGUAGE plpgsql STABLE SET search_path = public, pg_temp AS $$
BEGIN
    IF auth.uid() IS NULL OR NOT is_platform_admin(auth.uid()) THEN
        RAISE EXCEPTION 'Admin required' USING ERRCODE = '42501';
    END IF;
END $$;

-- A new guide starts hidden and empty, at the end of the list.
CREATE FUNCTION public.create_guide(p_title text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE clean text := btrim(coalesce(p_title, '')); base text; name text; n integer := 1; made uuid;
BEGIN
    PERFORM require_admin();
    IF length(clean) NOT BETWEEN 3 AND 80 THEN RAISE EXCEPTION 'Write a title of 3 to 80 characters'; END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended('library_guides', 0));
    base := coalesce(nullif(btrim(left(btrim(regexp_replace(lower(clean), '[^a-z0-9]+', '-', 'g'), '-'), 50), '-'), ''), 'guide');
    name := base;
    WHILE EXISTS (SELECT FROM library_guides WHERE slug = name) LOOP n := n + 1; name := base || '-' || n; END LOOP;
    INSERT INTO library_guides (slug, title, position)
        VALUES (name, clean, coalesce((SELECT max(position) FROM library_guides), 0) + 1) RETURNING id INTO made;
    INSERT INTO library_guide_versions (guide_id, version, title, summary, body, saved_by) VALUES (made, 1, clean, '', '', auth.uid());
    RETURN made;
END $$;

-- Saves a text and returns its version. It must start from the current
-- version, so two admins cannot overwrite each other without knowing.
CREATE FUNCTION public.save_guide(p_guide uuid, p_version integer, p_title text, p_summary text, p_body text) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE g library_guides; clean text := btrim(coalesce(p_title, '')); line text := btrim(coalesce(p_summary, '')); words text := btrim(coalesce(p_body, ''));
BEGIN
    PERFORM require_admin();
    SELECT * INTO g FROM library_guides WHERE id = p_guide FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'This guide is gone'; END IF;
    IF g.version IS DISTINCT FROM p_version THEN
        RAISE EXCEPTION 'Someone else saved this guide after you opened it' USING ERRCODE = 'PT409';
    END IF;
    IF length(clean) NOT BETWEEN 3 AND 80 THEN RAISE EXCEPTION 'Write a title of 3 to 80 characters'; END IF;
    IF length(line) > 200 THEN RAISE EXCEPTION 'Keep the short description under 200 characters'; END IF;
    IF length(words) > 60000 THEN RAISE EXCEPTION 'This guide is too long. Split it in two.'; END IF;
    IF NOT guide_body_ok(words) THEN RAISE EXCEPTION 'This text holds formatting a guide cannot show'; END IF;
    IF g.published_at IS NOT NULL AND guide_word_count(words) < 10 THEN RAISE EXCEPTION 'A published guide needs text. Hide it first if you want to empty it.'; END IF;
    IF (g.title, g.summary, g.body) IS NOT DISTINCT FROM (clean, line, words) THEN RETURN g.version; END IF;
    UPDATE library_guides SET title = clean, summary = line, body = words, version = g.version + 1, updated_at = now() WHERE id = p_guide;
    INSERT INTO library_guide_versions (guide_id, version, title, summary, body, saved_by)
        VALUES (p_guide, g.version + 1, clean, line, words, auth.uid());
    RETURN g.version + 1;
END $$;

CREATE FUNCTION public.publish_guide(p_guide uuid, p_on boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE g library_guides;
BEGIN
    PERFORM require_admin();
    SELECT * INTO g FROM library_guides WHERE id = p_guide FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'This guide is gone'; END IF;
    IF p_on IS NOT TRUE AND g.slug = 'rules' THEN RAISE EXCEPTION 'The rules stay visible: the welcome checklist and applicants need them'; END IF;
    IF p_on AND guide_word_count(g.body) < 10 THEN RAISE EXCEPTION 'Write the guide first, then publish it'; END IF;
    UPDATE library_guides SET published_at = CASE WHEN p_on THEN coalesce(published_at, now()) END WHERE id = p_guide;
END $$;

-- The whole list in its new order, so two admins cannot mix two orders.
CREATE FUNCTION public.order_guides(p_guides uuid[]) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    PERFORM require_admin();
    PERFORM pg_advisory_xact_lock(hashtextextended('library_guides', 0));
    IF (SELECT count(*) FROM library_guides) IS DISTINCT FROM cardinality(p_guides)
        OR (SELECT count(DISTINCT id) FROM library_guides WHERE id = ANY(p_guides)) IS DISTINCT FROM cardinality(p_guides)::bigint
    THEN RAISE EXCEPTION 'The list changed. Reload the page and try again.'; END IF;
    UPDATE library_guides g SET position = o.n FROM unnest(p_guides) WITH ORDINALITY AS o(id, n) WHERE g.id = o.id AND g.position <> o.n;
END $$;

REVOKE ALL ON FUNCTION public.guide_body_ok(text), public.guide_word_count(text), public.is_applicant(), public.rules_read_at(), public.require_admin(),
    public.create_guide(text), public.save_guide(uuid, integer, text, text, text), public.publish_guide(uuid, boolean),
    public.order_guides(uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_applicant(), public.rules_read_at(), public.create_guide(text), public.save_guide(uuid, integer, text, text, text),
    public.publish_guide(uuid, boolean), public.order_guides(uuid[]) TO authenticated;
