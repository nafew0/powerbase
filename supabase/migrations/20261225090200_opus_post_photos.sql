-- Photos in posts. Fixes two problems found while building the mobile app.

-- 1. A member could attach a photo to anyone's post or message by naming its
-- id. New photos may only point at the uploader's own post or message.
CREATE POLICY "Attach photos only to your own content" ON public.assets AS RESTRICTIVE FOR INSERT TO authenticated
    WITH CHECK (
        (post_id IS NULL OR EXISTS (SELECT 1 FROM posts p WHERE p.id = assets.post_id AND p.author_id = auth.uid()))
        AND (message_id IS NULL OR EXISTS (SELECT 1 FROM messages m WHERE m.id = assets.message_id AND m.sender_id = auth.uid()))
    );

-- 2. The web uploads a photo first and links it to the post afterwards, which
-- this trigger refused, so posts with photos failed. An unused photo can now
-- be linked once, to the uploader's own post. Everything else stays fixed.
CREATE OR REPLACE FUNCTION public.protect_asset_fields()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    IF auth.uid() IS NULL THEN RETURN NEW; END IF;
    IF TG_OP = 'INSERT' THEN
        IF NEW.uploaded_by <> auth.uid() THEN RAISE EXCEPTION 'Invalid uploader identity'; END IF;
        IF NEW.storage_key IS NULL OR NEW.storage_key NOT LIKE 'users/' || auth.uid()::text || '/%' THEN
            RAISE EXCEPTION 'Invalid storage object ownership';
        END IF;
        RETURN NEW;
    END IF;
    IF (NEW.uploaded_by, NEW.storage_key, NEW.file_url, NEW.message_id, NEW.feature_request_id)
        IS DISTINCT FROM (OLD.uploaded_by, OLD.storage_key, OLD.file_url, OLD.message_id, OLD.feature_request_id)
    THEN RAISE EXCEPTION 'Asset ownership and storage fields are immutable'; END IF;
    IF NEW.post_id IS DISTINCT FROM OLD.post_id AND NOT (
        OLD.post_id IS NULL AND OLD.message_id IS NULL AND OLD.uploaded_by = auth.uid()
        AND EXISTS (SELECT 1 FROM posts p WHERE p.id = NEW.post_id AND p.author_id = auth.uid()))
    THEN RAISE EXCEPTION 'Asset ownership and storage fields are immutable'; END IF;
    RETURN NEW;
END $$;

-- 3. A post and its photos in one step, for the mobile app: all or nothing.
-- SECURITY INVOKER, so the rules for posts and photos above still decide.
CREATE FUNCTION public.create_post(p_group uuid, p_title text, p_content text, p_photos jsonb DEFAULT '[]'::jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
DECLARE made uuid; photo jsonb;
BEGIN
    IF jsonb_typeof(p_photos) <> 'array' OR jsonb_array_length(p_photos) > 4 THEN
        RAISE EXCEPTION 'A post can have up to 4 photos';
    END IF;
    INSERT INTO posts (group_id, author_id, title, content)
    VALUES (p_group, auth.uid(), nullif(btrim(p_title), ''), p_content) RETURNING id INTO made;
    FOR photo IN SELECT * FROM jsonb_array_elements(p_photos) LOOP
        IF photo->>'key' NOT LIKE 'users/' || auth.uid()::text || '/groups/' || p_group::text || '/posts/%' THEN
            RAISE EXCEPTION 'Invalid photo';
        END IF;
        INSERT INTO assets (filename, file_url, storage_key, mime_type, asset_type, uploaded_by, post_id)
        VALUES (COALESCE(nullif(photo->>'name', ''), 'photo.jpg'), 'private:' || (photo->>'key'), photo->>'key', 'image/jpeg', 'image', auth.uid(), made);
    END LOOP;
    RETURN made;
END $$;
REVOKE ALL ON FUNCTION public.create_post(uuid, text, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_post(uuid, text, text, jsonb) TO authenticated;
