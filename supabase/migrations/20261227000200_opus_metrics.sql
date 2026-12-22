-- P9 admin metrics: the five weekly numbers of document 17, where members come
-- from, and what waits for a decision. A week starts on Monday 00:00 New York time.
--
-- Two numbers needed something nobody stored, so this adds the smallest
-- measure for each: the days a member opened PowerBase, and the minutes an
-- admin page was in use. Neither says what someone looked at.

-- 1. The days a member was here. The app already reports "I am here" on the
-- profile (web and phone), so no screen has to change.
CREATE TABLE public.member_visits (
    user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    day date NOT NULL,
    PRIMARY KEY (user_id, day)
);
COMMENT ON TABLE member_visits IS 'One row per member and New York day with the app open. Only for the "came back in week two" number.';
CREATE FUNCTION public.note_visit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    INSERT INTO member_visits (user_id, day) VALUES (NEW.id, et_day(now())) ON CONFLICT DO NOTHING;
    RETURN NULL;
END $$;
-- Only "I am here", not "I am leaving", so a tab closed after midnight is no visit.
CREATE TRIGGER note_visit AFTER UPDATE OF last_seen_at ON profiles
    FOR EACH ROW WHEN (NEW.is_online AND NEW.last_seen_at IS DISTINCT FROM OLD.last_seen_at) EXECUTE FUNCTION note_visit();

-- 2. Minutes of admin work, one total per person and day.
CREATE TABLE public.admin_minutes (
    user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    day date NOT NULL,
    minutes integer NOT NULL DEFAULT 1 CHECK (minutes BETWEEN 1 AND 1440),
    last_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, day)
);
COMMENT ON TABLE admin_minutes IS 'Minutes with an admin page open and in use, for the "admin time" number.';
-- The admin pages call this once a minute while someone uses them. Two tabs, or
-- a script, cannot count a minute twice.
CREATE FUNCTION public.log_admin_minute() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    IF auth.uid() IS NULL OR NOT is_platform_moderator(auth.uid()) THEN RAISE EXCEPTION 'Admin required' USING ERRCODE = '42501'; END IF;
    INSERT INTO admin_minutes AS a (user_id, day) VALUES (auth.uid(), et_day(now()))
    ON CONFLICT (user_id, day) DO UPDATE SET minutes = least(a.minutes + 1, 1440), last_at = now() WHERE a.last_at <= now() - interval '55 seconds';
END $$;

ALTER TABLE member_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_minutes ENABLE ROW LEVEL SECURITY;
-- Nobody reads these rows; admin_metrics() gives counts only.
REVOKE ALL ON member_visits, admin_minutes FROM PUBLIC, anon, authenticated;
GRANT ALL ON member_visits, admin_minutes TO service_role;
CREATE POLICY "Require active MFA-valid session" ON member_visits AS RESTRICTIVE TO authenticated USING (is_session_allowed()) WITH CHECK (is_session_allowed());
CREATE POLICY "Require active MFA-valid session" ON admin_minutes AS RESTRICTIVE TO authenticated USING (is_session_allowed()) WITH CHECK (is_session_allowed());

-- 3. The five numbers for the last finished weeks and the running one, oldest first.
-- Counts, not percentages, so the page can say "3 of 4".
CREATE FUNCTION public.admin_metrics(p_now timestamptz DEFAULT now(), p_weeks integer DEFAULT 8) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
    PERFORM require_admin();
    RETURN (WITH started AS (
        SELECT (SELECT min(day) FROM member_visits) AS visits, (SELECT min(day) FROM admin_minutes) AS admin
    ), weeks AS (
        SELECT et_week(p_now) - 7 * n AS week, n = 0 AS running,
            et_midnight(et_week(p_now) - 7 * n) AS from_at, least(et_midnight(et_week(p_now) - 7 * n + 7), p_now) AS to_at
        FROM generate_series(0, least(greatest(coalesce(p_weeks, 8), 1), 52)) AS n
    ), people AS (
        SELECT id, approved_at, et_day(approved_at) AS joined, coalesce(is_banned AND (ban_expires_at IS NULL OR ban_expires_at > now()), false) AS removed
        FROM profiles WHERE member_status = 'approved' AND coalesce(role::text, 'user') = 'user' AND approved_at IS NOT NULL
    ), second_week AS (
        -- Days 8 to 14. Only members whose whole second week was measured.
        SELECT et_week(et_midnight(p.joined + 13)) AS week, EXISTS (SELECT FROM member_visits v
            WHERE v.user_id = p.id AND v.day BETWEEN p.joined + 7 AND p.joined + 13) AS returned
        FROM people p, started s WHERE p.joined + 13 < et_day(p_now) AND s.visits <= p.joined + 7
    )
    SELECT jsonb_build_object('visits_since', s.visits, 'admin_since', s.admin, 'weeks', (SELECT jsonb_agg(jsonb_build_object(
        'week', w.week, 'running', w.running,
        'members', (SELECT count(*) FROM people p WHERE p.approved_at < w.to_at AND NOT p.removed),
        -- Requests count once they had their 48 hours.
        'requests', r.ripe, 'answered', r.answered,
        -- The buyer is first asked on day 3.
        'asked', r.asked, 'connected', r.connected,
        'finished', m.finished, 'returned', m.returned,
        'admin_minutes', CASE WHEN w.week + 6 >= s.admin THEN (SELECT coalesce(sum(a.minutes), 0) FROM admin_minutes a WHERE a.day BETWEEN w.week AND w.week + 6) END
    ) ORDER BY w.week) FROM weeks w
        CROSS JOIN LATERAL (SELECT count(*) FILTER (WHERE q.created_at <= p_now - interval '48 hours') AS ripe,
            count(*) FILTER (WHERE q.created_at <= p_now - interval '48 hours' AND q.first_interest_at <= q.created_at + interval '48 hours') AS answered,
            count(*) FILTER (WHERE q.created_at <= p_now - interval '3 days') AS asked,
            count(*) FILTER (WHERE q.created_at <= p_now - interval '3 days' AND q.connected_at IS NOT NULL) AS connected
            FROM service_requests q WHERE q.created_at >= w.from_at AND q.created_at < w.to_at) r
        CROSS JOIN LATERAL (SELECT count(*) AS finished, count(*) FILTER (WHERE x.returned) AS returned FROM second_week x WHERE x.week = w.week) m)
    ) FROM started s);
END $$;

-- 4. Where members come from: each QR code, people without one, and each
-- admin's invitations. All time, and since the start of the week eight weeks ago.
CREATE FUNCTION public.admin_sources(p_now timestamptz DEFAULT now()) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE since timestamptz := et_midnight(et_week(p_now) - 56);
BEGIN
    PERFORM require_admin();
    RETURN jsonb_build_object('since', since,
        -- An invited member answers no questions, so an application has an answer.
        'sources', (SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.applied DESC, x.label), '[]') FROM (
            SELECT s.code, s.label, count(a.user_id) AS applied, count(a.user_id) FILTER (WHERE a.status = 'approved') AS approved,
                count(a.user_id) FILTER (WHERE a.status = 'pending') AS waiting,
                count(a.user_id) FILTER (WHERE a.submitted_at >= since) AS applied_recent,
                count(a.user_id) FILTER (WHERE a.submitted_at >= since AND a.status = 'approved') AS approved_recent
            FROM (SELECT code, label FROM qr_sources UNION ALL SELECT NULL, 'No QR code') s
            LEFT JOIN applications a ON a.source_code IS NOT DISTINCT FROM s.code AND a.contribution IS NOT NULL
            GROUP BY s.code, s.label) x),
        'invites', (SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.sent DESC, x.label), '[]') FROM (
            SELECT coalesce(p.display_name, 'A former admin') AS label, count(*) AS sent, count(i.accepted_at) AS joined,
                count(*) FILTER (WHERE i.accepted_at IS NULL AND i.revoked_at IS NULL AND i.expires_at > p_now) AS waiting,
                count(*) FILTER (WHERE i.sent_at >= since) AS sent_recent,
                count(i.accepted_at) FILTER (WHERE i.sent_at >= since) AS joined_recent
            FROM invites i LEFT JOIN profiles p ON p.id = i.invited_by GROUP BY i.invited_by, p.display_name) x));
END $$;

-- 5. What waits for an admin: how many, and since when. P8 adds 'reports' here
-- (CREATE OR REPLACE, one more key); the dashboard shows it as soon as it exists.
CREATE FUNCTION public.admin_waiting() RETURNS jsonb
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
            AND NOT EXISTS (SELECT FROM request_interests i WHERE i.request_id = r.id AND i.withdrawn_at IS NULL)));
END $$;

REVOKE ALL ON FUNCTION public.note_visit(), public.log_admin_minute(), public.admin_metrics(timestamptz, integer),
    public.admin_sources(timestamptz), public.admin_waiting() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.log_admin_minute(), public.admin_metrics(timestamptz, integer), public.admin_sources(timestamptz),
    public.admin_waiting() TO authenticated;
