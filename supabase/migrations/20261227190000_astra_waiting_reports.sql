-- P8 meets P9: open reports join the list of what waits for an admin.
CREATE OR REPLACE FUNCTION public.admin_waiting() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    PERFORM require_admin();
    RETURN jsonb_build_object(
        'applications', (SELECT jsonb_build_object('count', count(*), 'oldest', min(submitted_at)) FROM applications WHERE status = 'pending'),
        'points', (SELECT jsonb_build_object('count', count(*), 'oldest', min(created_at)) FROM point_reports WHERE answered_at IS NULL),
        'week_one', (SELECT jsonb_build_object('count', count(DISTINCT c.user_id), 'oldest', min(c.checked_at))
            FROM week_one_checks c WHERE c.needs_review),
        -- The same requests as "Nobody interested yet" on the Requests page.
        'requests', (SELECT jsonb_build_object('count', count(*), 'oldest', min(r.created_at), 'with_holder', count(*) FILTER (WHERE r.opens_at > now()))
            FROM service_requests r WHERE r.status = 'open' AND r.closes_at > now()
            AND NOT EXISTS (SELECT FROM request_interests i WHERE i.request_id = r.id AND i.withdrawn_at IS NULL)),
        -- One per reported item, as in the queue on /admin/reports.
        'reports', (SELECT jsonb_build_object('count', count(DISTINCT (kind, target_id)), 'oldest', min(created_at)) FROM content_reports WHERE status = 'open'));
END $$;
