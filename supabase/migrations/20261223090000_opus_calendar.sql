-- Calendar (Opus): Roost's events, switched on for v1. Rules are replaced, no
-- table or function is dropped.

-- PowerBase admins manage every event. A league's or classroom's own admins and
-- moderators manage the events of that group.
CREATE FUNCTION public.can_manage_event(p_group_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
    SELECT public.is_platform_admin(auth.uid())
        OR (p_group_id IS NOT NULL AND public.is_group_admin_or_mod(p_group_id,auth.uid()))
$$;
REVOKE ALL ON FUNCTION can_manage_event FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION can_manage_event TO authenticated;

-- Events follow the same reading rule as posts and lessons: community events and
-- those of public groups are open to every member, private groups to their own.
DROP POLICY "Events viewable by group members and platform admins" ON events;
CREATE POLICY "Entitled members can view events" ON events FOR SELECT TO authenticated
    USING (group_id IS NULL OR public.can_access_group(auth.uid(),group_id) OR public.is_platform_admin(auth.uid()));
DROP POLICY "Users can create events" ON events;
CREATE POLICY "Managers create events" ON events FOR INSERT TO authenticated
    WITH CHECK (auth.uid()=created_by AND public.can_manage_event(group_id));
DROP POLICY "Creators, group admins, and platform admins can update events" ON events;
CREATE POLICY "Managers update events" ON events FOR UPDATE TO authenticated
    USING (public.can_manage_event(group_id)) WITH CHECK (public.can_manage_event(group_id));
DROP POLICY "Creators, group admins, and platform admins can delete events" ON events;
CREATE POLICY "Managers delete events" ON events FOR DELETE TO authenticated
    USING (public.can_manage_event(group_id));

-- An answer needs an event the member can see. These subqueries run under the
-- events policy above, so both always agree.
DROP POLICY "Event attendees viewable by everyone or group members" ON event_attendees;
CREATE POLICY "Answers are visible with their event" ON event_attendees FOR SELECT TO authenticated
    USING (EXISTS (SELECT 1 FROM events e WHERE e.id=event_id));
DROP POLICY "Users can RSVP to events" ON event_attendees;
CREATE POLICY "Members answer events they can see" ON event_attendees FOR INSERT TO authenticated
    WITH CHECK (auth.uid()=user_id AND EXISTS (SELECT 1 FROM events e WHERE e.id=event_id));
DROP POLICY "Users can update their RSVP" ON event_attendees;
CREATE POLICY "Members change their own answer" ON event_attendees FOR UPDATE TO authenticated
    USING (auth.uid()=user_id) WITH CHECK (auth.uid()=user_id AND EXISTS (SELECT 1 FROM events e WHERE e.id=event_id));

-- The join button opens this address, so only web links are allowed.
ALTER TABLE events ADD CONSTRAINT events_meeting_link CHECK (meeting_url ~* '^https?://[^[:space:]]+$');

-- Answering an event earns no points (docs/REWARD_CONTRACT.md §1). Roost gave 15.
CREATE OR REPLACE FUNCTION public.trigger_event_attendance_points() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
    RETURN NEW;
END $$;
