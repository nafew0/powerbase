import { supabase } from './client';
import type { Person } from './feed';

export interface LeagueInfo { id: string; name: string; slug: string; description: string | null; members: number; joined: boolean }

/** Leagues only. Classrooms are groups too, and have their own section (M4). */
export async function listLeagues(userId: string): Promise<LeagueInfo[]> {
    const [groups, mine] = await Promise.all([
        supabase.from('groups').select('id, name, slug, description, group_members(count)').eq('kind', 'league').order('created_at'),
        supabase.from('group_members').select('group_id').eq('user_id', userId),
    ]);
    if (groups.error) throw groups.error;
    if (mine.error) throw mine.error;
    const joined = new Set(mine.data.map(row => row.group_id));
    return (groups.data as unknown as { id: string; name: string; slug: string; description: string | null; group_members: { count: number }[] }[])
        .map(({ group_members, ...group }) => ({ ...group, members: group_members[0]?.count ?? 0, joined: joined.has(group.id) }));
}

export interface Member extends Person { league_role: string | null }

export async function groupMembers(groupId: string, limit = 60): Promise<Member[]> {
    const { data, error } = await supabase.from('group_members').select('role, person:profiles!user_id(id, username, name:display_name, avatar_url, role)').eq('group_id', groupId).order('joined_at', { ascending: false }).limit(limit);
    if (error) throw error;
    return (data as unknown as { role: string | null; person: Person | null }[]).flatMap(row => (row.person ? [{ ...row.person, league_role: row.role }] : []));
}

export async function setMembership(groupId: string, userId: string, join: boolean): Promise<void> {
    const { error } = join
        ? await supabase.from('group_members').insert({ group_id: groupId, user_id: userId, role: 'member' })
        : await supabase.from('group_members').delete().eq('group_id', groupId).eq('user_id', userId);
    if (error && error.code !== '23505') throw error;
}

export async function searchMembers(term: string): Promise<Person[]> {
    const { data, error } = await supabase.rpc('search_users', { p_search_term: term.trim() });
    if (error) throw error;
    return (data ?? []).map(row => ({ id: row.id, username: row.username, name: row.display_name, avatar_url: row.avatar_url, role: null }));
}
