import { supabase } from './client';

export type Rsvp = 'going' | 'maybe' | 'not_going';
export interface Attendee { user_id: string; status: Rsvp | null; person: { id: string; name: string; avatar_url: string | null } | null }
export interface Event {
    id: string; title: string; description: string | null; start_time: string; end_time: string; location: string | null;
    is_virtual: boolean | null; meeting_url: string | null;
    group: { id: string; name: string; slug: string; kind: string } | null;
    attendees: Attendee[];
}

const EVENT = 'id, title, description, start_time, end_time, location, is_virtual, meeting_url, group:groups!group_id(id, name, slug, kind), attendees:event_attendees(user_id, status, person:profiles!user_id(id, name:display_name, avatar_url))';

/** Events that touch these days, or everything not over yet. */
export async function listEvents({ from = new Date(), to, group }: { from?: Date; to?: Date; group?: string }): Promise<Event[]> {
    let query = supabase.from('events').select(EVENT).gte('end_time', from.toISOString()).order('start_time').limit(200);
    if (to) query = query.lte('start_time', to.toISOString());
    if (group) query = query.eq('group_id', group);
    const { data, error } = await query;
    if (error) throw error;
    return data as unknown as Event[];
}

export async function getEvent(id: string): Promise<Event | null> {
    const { data, error } = await supabase.from('events').select(EVENT).eq('id', id).maybeSingle();
    if (error) throw error;
    return data as unknown as Event | null;
}

export async function answerEvent(eventId: string, userId: string, status: Rsvp): Promise<void> {
    const { error } = await supabase.from('event_attendees').upsert({ event_id: eventId, user_id: userId, status }, { onConflict: 'event_id,user_id' });
    if (error) throw error;
}
