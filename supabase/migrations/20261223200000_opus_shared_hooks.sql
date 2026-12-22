-- Shared base for P4 (business profiles) and P5 (points engine), so the two
-- phases can be built side by side without touching each other's objects.

-- 1. When a member was approved: the start of "7 days" (P4) and of week one (P5).
ALTER TABLE public.profiles ADD COLUMN approved_at timestamptz;
UPDATE public.profiles p SET approved_at = COALESCE(
    (SELECT a.reviewed_at FROM public.applications a WHERE a.user_id = p.id AND a.status = 'approved'),
    p.created_at, now())
WHERE p.member_status = 'approved';

-- Runs after guard_membership (triggers fire in name order).
CREATE FUNCTION public.stamp_approved_at() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
    IF TG_OP = 'UPDATE' AND current_user IN ('authenticated', 'anon')
        AND NEW.approved_at IS DISTINCT FROM OLD.approved_at THEN
        RAISE EXCEPTION 'Membership is managed by PowerBase';
    END IF;
    IF NEW.member_status = 'approved' AND NEW.approved_at IS NULL THEN
        NEW.approved_at := now();
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER stamp_approved_at BEFORE INSERT OR UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.stamp_approved_at();

-- 2. A member's points of all time. Internal: P4's unlock rule and P5 use it.
CREATE FUNCTION public.member_points(p_user uuid) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
    SELECT COALESCE(sum(points), 0)::integer FROM point_activities WHERE user_id = p_user
$$;

-- 3. Reward hooks. Any phase calls them from its own triggers. They do nothing
-- until P5 replaces their bodies (CREATE OR REPLACE, same signatures).
CREATE FUNCTION public.award_achievement(
    p_user uuid, p_key text, p_period_start date DEFAULT NULL, p_metadata jsonb DEFAULT '{}'::jsonb
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    RETURN;
END $$;
CREATE FUNCTION public.complete_checklist_step(p_user uuid, p_step text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    RETURN;
END $$;

REVOKE ALL ON FUNCTION public.member_points(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.award_achievement(uuid, text, date, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.complete_checklist_step(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.member_points(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.award_achievement(uuid, text, date, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.complete_checklist_step(uuid, text) TO service_role;
