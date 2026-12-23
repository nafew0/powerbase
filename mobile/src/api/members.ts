import { supabase } from './client';
import { FORMER_MEMBER } from '../features/safety/people';
import type { Person } from './feed';

export interface MemberPage extends Person { bio: string | null; online: boolean }

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** By id, or by username: alert links written for the web use usernames. */
export async function memberPage(id: string): Promise<MemberPage | null> {
    const { data, error } = await supabase.from('profiles').select('id, username, name:display_name, avatar_url, role, bio, is_online, last_seen_at').eq(UUID.test(id) ? 'id' : 'username', id).maybeSingle();
    if (error) throw error;
    // Deleted accounts share one row that keeps their old posts. It is nobody.
    if (!data || data.username === FORMER_MEMBER) return null;
    const { is_online, last_seen_at, ...person } = data;
    // The same five minutes as the web.
    return { ...person, online: Boolean(is_online && last_seen_at && Date.now() - Date.parse(last_seen_at) < 5 * 60_000) } as MemberPage;
}
