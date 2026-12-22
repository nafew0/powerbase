-- Photos keep the order they were chosen in. They were all saved with the same
-- time, so their order was random. Only the time of each photo changes here.
CREATE OR REPLACE FUNCTION public.create_post(p_group uuid, p_title text, p_content text, p_photos jsonb DEFAULT '[]'::jsonb)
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
        INSERT INTO assets (filename, file_url, storage_key, mime_type, asset_type, uploaded_by, post_id, created_at)
        VALUES (COALESCE(nullif(photo->>'name', ''), 'photo.jpg'), 'private:' || (photo->>'key'), photo->>'key', 'image/jpeg', 'image', auth.uid(), made, clock_timestamp());
    END LOOP;
    RETURN made;
END $$;
