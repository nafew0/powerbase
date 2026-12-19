-- System leagues predate the first admin. User-created groups still require
-- the authenticated admin as creator under the existing INSERT policy.
ALTER TABLE groups ALTER COLUMN created_by DROP NOT NULL;
CREATE OR REPLACE FUNCTION public.add_creator_as_admin()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    IF NEW.created_by IS NOT NULL THEN
        INSERT INTO group_members (group_id,user_id,role) VALUES (NEW.id,NEW.created_by,'admin');
    END IF;
    RETURN NEW;
END;
$$;

INSERT INTO groups (slug,name,description,is_private,is_premium) VALUES
    ('esmg','ESMG','Entrepreneurial Sales and Marketing Group · Global',false,false),
    ('sflbl','SFLBL','South Florida Business League',false,false),
    ('dfwbl','DFWBL','Dallas–Fort Worth Business League',false,false),
    ('mibl','MIBL','Michigan Business League',false,false)
ON CONFLICT (slug) DO NOTHING;

-- Carry former general posts into the global league.
UPDATE posts SET group_id=(SELECT id FROM groups WHERE slug='esmg') WHERE group_id IS NULL;
ALTER TABLE posts ALTER COLUMN group_id SET NOT NULL;

-- Switch together with FEATURE_PAYMENTS and VITE_FEATURE_PAYMENTS.
INSERT INTO site_settings (key,value) VALUES ('feature_payments','disabled') ON CONFLICT DO NOTHING;
CREATE OR REPLACE FUNCTION public.can_access_group(p_user_id uuid,p_group_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
    SELECT public.is_session_allowed() AND auth.uid()=p_user_id AND EXISTS (
        SELECT 1 FROM groups g WHERE g.id=p_group_id
        AND (NOT g.is_private OR public.is_group_member(g.id,p_user_id) OR public.is_platform_admin(p_user_id))
        AND (NOT g.is_premium OR public.has_premium_access(p_user_id) OR public.is_platform_admin(p_user_id)
             OR EXISTS (SELECT 1 FROM site_settings WHERE key='feature_payments' AND value='disabled'))
    )
$$;

CREATE POLICY "Post to joined leagues" ON posts AS RESTRICTIVE FOR INSERT TO authenticated
    WITH CHECK (author_id=auth.uid() AND (public.is_group_member(group_id,auth.uid()) OR public.is_platform_admin(auth.uid())));

-- Editing a post cannot transfer its audience or authorship.
CREATE FUNCTION public.guard_post_origin() RETURNS trigger LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
BEGIN
    IF (OLD.group_id,OLD.author_id) IS DISTINCT FROM (NEW.group_id,NEW.author_id) THEN
        RAISE EXCEPTION 'Post league and author cannot change';
    END IF;
    RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.guard_post_origin() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER guard_post_origin BEFORE UPDATE OF group_id,author_id ON posts
FOR EACH ROW EXECUTE FUNCTION public.guard_post_origin();

CREATE TABLE trades (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL CHECK (name=btrim(name) AND length(name) BETWEEN 1 AND 80),
    scope text NOT NULL CHECK (scope IN ('regional','esmg','all'))
);
CREATE UNIQUE INDEX trades_unique_name ON trades (scope,lower(name));
CREATE TABLE markets (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
    name text NOT NULL CHECK (name=btrim(name) AND length(name) BETWEEN 1 AND 80)
);
CREATE UNIQUE INDEX markets_unique_name ON markets (group_id,lower(name));
ALTER TABLE trades ENABLE ROW LEVEL SECURITY;
ALTER TABLE markets ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON trades,markets TO authenticated,service_role;
CREATE POLICY "Read trades" ON trades FOR SELECT TO authenticated USING (public.is_session_allowed());
CREATE POLICY "Read league markets" ON markets FOR SELECT TO authenticated USING (public.can_access_group(auth.uid(),group_id));
CREATE POLICY "Admins manage trades" ON trades FOR ALL TO authenticated
    USING (public.is_session_allowed() AND public.is_platform_admin(auth.uid()))
    WITH CHECK (public.is_session_allowed() AND public.is_platform_admin(auth.uid()));
CREATE POLICY "Admins manage markets" ON markets FOR ALL TO authenticated
    USING (public.is_session_allowed() AND public.is_platform_admin(auth.uid()))
    WITH CHECK (public.is_session_allowed() AND public.is_platform_admin(auth.uid()));
