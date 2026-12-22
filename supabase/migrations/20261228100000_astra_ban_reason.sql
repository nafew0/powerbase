-- Why a member was removed is between that member and the admins. Roost keeps
-- the reason on `profiles`, where every member could read it through the API.
-- It now lives in the closed schema `private`. Every way of removing someone
-- still writes profiles.ban_reason; the trigger moves it before it is stored.

CREATE TABLE private.ban_reasons (
    user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
    reason text NOT NULL
);
ALTER TABLE private.ban_reasons ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.ban_reasons FROM PUBLIC, anon, authenticated;

CREATE FUNCTION private.move_ban_reason() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    IF NEW.is_banned AND btrim(coalesce(NEW.ban_reason, '')) <> '' THEN
        INSERT INTO private.ban_reasons (user_id, reason) VALUES (NEW.id, NEW.ban_reason)
            ON CONFLICT (user_id) DO UPDATE SET reason = excluded.reason;
    ELSIF NEW.is_banned IS DISTINCT FROM OLD.is_banned THEN
        DELETE FROM private.ban_reasons WHERE user_id = NEW.id;
    END IF;
    NEW.ban_reason := NULL;
    RETURN NEW;
END $$;
-- Triggers run in name order, so this one comes after the checks on who may ban.
CREATE TRIGGER zz_move_ban_reason BEFORE UPDATE ON public.profiles FOR EACH ROW
    WHEN (NEW.ban_reason IS NOT NULL OR OLD.is_banned IS DISTINCT FROM NEW.is_banned) EXECUTE FUNCTION private.move_ban_reason();
UPDATE public.profiles SET ban_reason = ban_reason WHERE ban_reason IS NOT NULL;

-- The two functions that read the reason. The rest of each stays as it is.
DO $$
DECLARE body text; changed text;
BEGIN
    body := pg_get_functiondef('public.log_removal()'::regprocedure);
    changed := replace(body, 'btrim(NEW.ban_reason)', 'btrim((SELECT reason FROM private.ban_reasons WHERE user_id = NEW.id))');
    IF changed = body THEN RAISE EXCEPTION 'log_removal() has changed; check ban_reason'; END IF;
    EXECUTE changed;
    body := pg_get_functiondef('public.delete_member_account(uuid)'::regprocedure);
    changed := replace(body, 'btrim(person.ban_reason)', 'btrim((SELECT reason FROM private.ban_reasons WHERE user_id = p_user))');
    IF changed = body THEN RAISE EXCEPTION 'delete_member_account() has changed; check ban_reason'; END IF;
    EXECUTE changed;
END $$;

-- The member's own reason, for the page they see after a removal.
CREATE FUNCTION public.my_ban_reason() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT reason FROM private.ban_reasons WHERE user_id = auth.uid()
$$;
REVOKE ALL ON FUNCTION public.my_ban_reason(), private.move_ban_reason() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.my_ban_reason() TO authenticated;
