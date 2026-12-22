import { supabase } from './client';
import type { Person } from './feed';

export interface Conversation { other: Person & { online: boolean }; last_message: string; last_at: string; last_mine: boolean; last_photo: boolean; unread: number }
export interface ChatFile { id: string; url: string; type: string; name: string }
export interface Message { id: string; sender_id: string; content: string; created_at: string; is_read: boolean | null; files: ChatFile[] }
export interface Unread { messages: number; alerts: number }

export const CHAT_PAGE = 40;
/** What the web and the database write for a photo without words. */
export const PHOTO_ONLY = 'Attachment';

/** The generated types learn these functions at the next database merge. */
export async function conversations(): Promise<Conversation[]> {
    const { data, error } = await supabase.rpc('conversation_list' as never);
    if (error) throw error;
    return (data ?? []) as unknown as Conversation[];
}

export async function myUnread(): Promise<Unread> {
    const { data, error } = await supabase.rpc('my_unread' as never);
    if (error) throw error;
    return (data as unknown as Unread[])[0] ?? { messages: 0, alerts: 0 };
}

/** Newest first. */
export async function chatPage(me: string, other: string, before?: string): Promise<Message[]> {
    let query = supabase.from('messages')
        .select('id, sender_id, content, created_at, is_read, files:assets(id, url:file_url, type:asset_type, name:filename, created_at)')
        .or(`and(sender_id.eq.${me},recipient_id.eq.${other}),and(sender_id.eq.${other},recipient_id.eq.${me})`)
        .order('created_at', { ascending: false })
        .limit(CHAT_PAGE);
    if (before) query = query.lt('created_at', before);
    const { data, error } = await query;
    if (error) throw error;
    return (data as unknown as (Message & { files: (ChatFile & { created_at: string })[] })[])
        .map(message => ({ ...message, files: [...message.files].sort((a, b) => a.created_at.localeCompare(b.created_at)) }));
}

export async function sendMessage(to: string, text: string, photos: string[] = []): Promise<void> {
    const { error } = await supabase.rpc('send_message' as never, { p_to: to, p_content: text, p_photos: photos.map(key => ({ key })) } as never);
    if (error) throw error;
}

export async function deleteMessage(id: string): Promise<void> {
    const { data, error } = await supabase.from('messages').delete().eq('id', id).select('id');
    if (error) throw error;
    if (!data.length) throw new Error('You cannot delete this message.');
}

/** Reading a chat also clears its alerts, so the web bell does not keep counting them. */
export async function markChatRead(me: string, other: string): Promise<void> {
    const [messages] = await Promise.all([
        supabase.from('messages').update({ is_read: true, read_at: new Date().toISOString() }).eq('recipient_id', me).eq('sender_id', other).eq('is_read', false),
        supabase.from('notifications').update({ is_read: true }).eq('user_id', me).eq('type', 'new_message').eq('link', `/messages/${other}`).eq('is_read', false),
    ]);
    if (messages.error) throw messages.error;
}

/** The green dot. The same fields as the web, which counts five minutes as online. */
export async function setOnline(me: string, online: boolean): Promise<void> {
    await supabase.from('profiles').update({ is_online: online, last_seen_at: new Date().toISOString() }).eq('id', me);
}
