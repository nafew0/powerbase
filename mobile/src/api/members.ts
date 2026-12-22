import { supabase } from './client';
import type { Person } from './feed';

export interface MemberPage extends Person { bio: string | null }

export async function memberPage(id: string): Promise<MemberPage | null> {
    const { data, error } = await supabase.from('profiles').select('id, username, name:display_name, avatar_url, role, bio').eq('id', id).maybeSingle();
    if (error) throw error;
    return data as MemberPage | null;
}
