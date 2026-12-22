-- Classrooms (Opus): Roost's groups hold two kinds of space again. A league is
-- where members post; a classroom is a course with modules, lessons, files and
-- its own discussion. Roost tables are extended, nothing is dropped.

ALTER TABLE groups ADD COLUMN kind text NOT NULL DEFAULT 'league' CHECK (kind IN ('league','classroom'));
-- A group an admin already switched to Learn Mode is a classroom, unless it is
-- one of the four leagues.
UPDATE groups SET kind='classroom' WHERE layout_mode='learn' AND slug NOT IN ('esmg','sflbl','dfwbl','mibl');
CREATE INDEX idx_groups_kind ON groups(kind);

CREATE FUNCTION public.guard_group_kind() RETURNS trigger LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
BEGIN
    IF NEW.kind IS DISTINCT FROM OLD.kind THEN RAISE EXCEPTION 'A league cannot become a classroom, or the reverse'; END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER guard_group_kind BEFORE UPDATE OF kind ON groups FOR EACH ROW EXECUTE FUNCTION guard_group_kind();

-- Applications, invites and markets belong to leagues only.
CREATE FUNCTION public.guard_league_choice() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
    IF EXISTS (SELECT FROM groups WHERE id=ANY(NEW.league_ids) AND kind<>'league') THEN
        RAISE EXCEPTION 'Choose valid leagues';
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER guard_league_choice BEFORE INSERT OR UPDATE OF league_ids ON applications FOR EACH ROW EXECUTE FUNCTION guard_league_choice();
CREATE TRIGGER guard_league_choice BEFORE INSERT OR UPDATE OF league_ids ON invites FOR EACH ROW EXECUTE FUNCTION guard_league_choice();
CREATE FUNCTION public.guard_market_league() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
    IF EXISTS (SELECT FROM groups WHERE id=NEW.group_id AND kind<>'league') THEN RAISE EXCEPTION 'Markets belong to leagues'; END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER guard_market_league BEFORE INSERT OR UPDATE OF group_id ON markets FOR EACH ROW EXECUTE FUNCTION guard_market_league();
REVOKE ALL ON FUNCTION guard_group_kind,guard_league_choice,guard_market_league FROM PUBLIC,anon,authenticated;

-- Same as P3, limited to leagues.
CREATE OR REPLACE FUNCTION public.join_choices() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
    SELECT jsonb_build_object(
        'leagues',(SELECT jsonb_agg(jsonb_build_object('id',id,'name',name,'slug',slug,'description',description) ORDER BY name)
                   FROM groups WHERE NOT is_private AND kind='league'),
        'trades',(SELECT jsonb_agg(t ORDER BY name) FROM trades t),
        'markets',(SELECT jsonb_agg(m ORDER BY m.name) FROM markets m JOIN groups g ON g.id=m.group_id WHERE NOT g.is_private))
    WHERE onboarding_allowed() AND EXISTS (SELECT FROM profiles WHERE id=auth.uid() AND member_status<>'declined')
$$;

-- Lessons: an uploaded video, a YouTube or Vimeo link, or text only; plus notes
-- with images (sanitised HTML, cleaned again when shown).
ALTER TABLE recordings
    ADD COLUMN content text CHECK (length(content)<=100000),
    ALTER COLUMN video_url DROP NOT NULL,
    ALTER COLUMN video_platform DROP NOT NULL,
    ALTER COLUMN video_id DROP NOT NULL,
    DROP CONSTRAINT recordings_video_platform_check,
    ADD CONSTRAINT recordings_video_platform_check CHECK (video_platform IN ('youtube','vimeo','upload')),
    ADD CONSTRAINT recordings_video_complete CHECK (num_nonnulls(video_url,video_platform,video_id) IN (0,3)),
    -- An uploaded video must sit in this group's own video folder, so a lesson
    -- can never be pointed at another member's private file.
    ADD CONSTRAINT recordings_upload_path CHECK (video_platform IS DISTINCT FROM 'upload'
        OR video_url ~ ('^private:users/[a-f0-9-]{36}/groups/'||group_id::text||'/videos/[A-Za-z0-9._-]+$'));

-- Lessons added before this kept display_order 0. Number them by date.
UPDATE recordings r SET display_order=o.n FROM (
    SELECT id, row_number() OVER (PARTITION BY module_id ORDER BY display_order,created_at)-1 AS n
    FROM recordings WHERE module_id IS NOT NULL) o
WHERE o.id=r.id AND r.display_order<>o.n;

-- Roost let every member read a public group's lessons but only joined members
-- see its modules, so an open classroom looked empty until joining. Both now
-- follow the same rule.
DROP POLICY "Group members can view modules" ON modules;
CREATE POLICY "Entitled members can view modules" ON modules FOR SELECT TO authenticated
    USING (public.can_access_group(auth.uid(),group_id) OR public.is_platform_admin(auth.uid()));
