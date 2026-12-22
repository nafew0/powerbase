import { supabase } from './client';

export interface Alert { id: string; type: string; title: string; message: string | null; link: string | null; is_read: boolean | null; created_at: string }

export const ALERT_PAGE = 30;

/** Chat messages have their own list, so they are left out here. */
export async function alertPage(me: string, before?: string): Promise<Alert[]> {
    let query = supabase.from('notifications').select('id, type, title, message, link, is_read, created_at').eq('user_id', me).neq('type', 'new_message').order('created_at', { ascending: false }).limit(ALERT_PAGE);
    if (before) query = query.lt('created_at', before);
    const { data, error } = await query;
    if (error) throw error;
    return data as Alert[];
}

export async function markAlertRead(id: string): Promise<void> {
    const { error } = await supabase.from('notifications').update({ is_read: true }).eq('id', id);
    if (error) throw error;
}

export async function markAlertsRead(me: string): Promise<void> {
    const { error } = await supabase.from('notifications').update({ is_read: true }).eq('user_id', me).eq('is_read', false).neq('type', 'new_message');
    if (error) throw error;
}

/** Topics turned off for phone notifications. No row means on. */
export async function mutedTopics(): Promise<string[]> {
    const { data, error } = await supabase.from('push_muted' as never).select('topic');
    if (error) throw error;
    return (data as unknown as { topic: string }[]).map(row => row.topic);
}

export async function setTopic(me: string, topic: string, on: boolean): Promise<void> {
    const { error } = on
        ? await supabase.from('push_muted' as never).delete().eq('user_id', me).eq('topic', topic)
        : await supabase.from('push_muted' as never).insert({ user_id: me, topic } as never);
    if (error && error.code !== '23505') throw error;
}
