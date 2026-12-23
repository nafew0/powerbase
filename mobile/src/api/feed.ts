import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './client';

export type ReactionType = 'like' | 'love' | 'fire' | 'clap' | 'think' | 'haha';
export interface Person { id: string; username: string; name: string; avatar_url: string | null; role: string | null }
export interface League { id: string; name: string; slug: string; kind: string }
export interface Post {
    id: string;
    title: string | null;
    content: string;
    created_at: string;
    is_pinned: boolean;
    is_edited: boolean;
    author: Person;
    league: League;
    comment_count: number;
    reactions: Partial<Record<ReactionType, number>>;
    my_reaction: ReactionType | null;
    images: { id: string; url: string }[];
}
export interface Comment {
    id: string;
    content: string;
    created_at: string;
    is_edited: boolean | null;
    parent_comment_id: string | null;
    /** Set when the team hid it; only the writer and the team still get it. */
    hidden_at: string | null;
    author: Person;
    likes: number;
    liked: boolean;
}

export const PAGE = 15;
const PERSON = 'id, username, name:display_name, avatar_url, role';

interface PageArgs { group?: string | null; author?: string; post?: string; before?: Pick<Post, 'id' | 'created_at'>; limit?: number }

/** The generated types learn this function at the next database merge. */
export async function feedPage({ group, author, post, before, limit = PAGE }: PageArgs): Promise<Post[]> {
    const { data, error } = await supabase.rpc('feed_page' as never, {
        p_group: group ?? null, p_author: author ?? null, p_post: post ?? null,
        p_before: before?.created_at ?? null, p_before_id: before?.id ?? null, p_limit: limit,
    } as never);
    if (error) throw error;
    return (data ?? []) as unknown as Post[];
}

export async function onePost(id: string): Promise<Post | null> {
    return (await feedPage({ post: id }))[0] ?? null;
}

export async function createPost(post: { group: string; title: string; html: string; photos: string[] }): Promise<string> {
    const { data, error } = await supabase.rpc('create_post' as never, {
        p_group: post.group, p_title: post.title, p_content: post.html, p_photos: post.photos.map(key => ({ key })),
    } as never);
    if (error) throw error;
    return data as unknown as string;
}

export async function updatePost(id: string, title: string, html: string): Promise<void> {
    const { data, error } = await supabase.from('posts').update({ title: title.trim() || null, content: html, is_edited: true, updated_at: new Date().toISOString() }).eq('id', id).select('id');
    if (error) throw error;
    if (!data.length) throw new Error('You can no longer edit this post.');
}

export async function deletePost(id: string): Promise<void> {
    const { data, error } = await supabase.from('posts').delete().eq('id', id).select('id');
    if (error) throw error;
    if (!data.length) throw new Error('You cannot delete this post.');
}

export async function react(userId: string, on: 'post' | 'comment', id: string, type: ReactionType): Promise<void> {
    const { error } = await supabase.rpc('toggle_reaction', { p_user_id: userId, p_reactable_type: on, p_reactable_id: id, p_reaction_type: type });
    if (error) throw error;
}

export async function listComments(target: { post: string } | { recording: string }, userId: string): Promise<Comment[]> {
    const query = supabase.from('comments').select(`id, content, created_at, is_edited, parent_comment_id, hidden_at, author:profiles!author_id(${PERSON})`);
    const { data, error } = await ('post' in target ? query.eq('post_id', target.post) : query.eq('recording_id', target.recording)).order('created_at').limit(500);
    if (error) throw error;
    const rows = data as unknown as Omit<Comment, 'likes' | 'liked'>[];
    if (!rows.length) return [];
    const { data: reactions } = await supabase.from('reactions').select('reactable_id, user_id').eq('reactable_type', 'comment').in('reactable_id', rows.map(row => row.id));
    return rows.map(row => {
        const mine = (reactions ?? []).filter(r => r.reactable_id === row.id);
        return { ...row, likes: mine.length, liked: mine.some(r => r.user_id === userId) };
    });
}

export async function addComment(target: { post: string } | { recording: string }, userId: string, content: string, parent: string | null): Promise<void> {
    const { error } = await supabase.from('comments').insert({
        author_id: userId, content: content.trim(), parent_comment_id: parent,
        ...('post' in target ? { post_id: target.post } : { recording_id: target.recording }),
    });
    if (error) throw error;
}

export async function deleteComment(id: string): Promise<void> {
    const { data, error } = await supabase.from('comments').delete().eq('id', id).select('id');
    if (error) throw error;
    if (!data.length) throw new Error('You cannot delete this comment.');
}

export interface Announcement { id: string; title: string; content: string; is_dismissible: boolean | null }

/**
 * Current announcements for everyone. The database's own function for this
 * (get_active_announcements) never returns a row, so this reads the tables;
 * their access rules already leave out inactive, early and expired ones.
 */
export async function announcements(userId: string): Promise<Announcement[]> {
    const [active, hidden] = await Promise.all([
        supabase.from('announcements').select('id, title, content, is_dismissible').eq('scope', 'global').eq('is_active', true).order('created_at', { ascending: false }).limit(5),
        supabase.from('announcement_dismissals').select('announcement_id').eq('user_id', userId),
    ]);
    if (active.error) throw active.error;
    const gone = new Set((hidden.data ?? []).map(row => row.announcement_id));
    return active.data.filter(item => !gone.has(item.id));
}

export async function dismissAnnouncement(id: string, userId: string): Promise<void> {
    const { error } = await supabase.from('announcement_dismissals').insert({ announcement_id: id, user_id: userId });
    if (error && error.code !== '23505') throw error; // already dismissed is fine
}

export async function isFollowing(me: string, other: string): Promise<boolean> {
    const { data, error } = await supabase.from('follows').select('id').eq('follower_id', me).eq('following_id', other).maybeSingle();
    if (error) throw error;
    return Boolean(data);
}

export async function setFollowing(me: string, other: string, on: boolean): Promise<void> {
    const { error } = on
        ? await supabase.from('follows').insert({ follower_id: me, following_id: other })
        : await supabase.from('follows').delete().eq('follower_id', me).eq('following_id', other);
    if (error && error.code !== '23505') throw error;
}

export interface MyPoints { points: number; streak: number }

/** My total and streak, from the points engine (docs/REWARD_CONTRACT.md). */
export async function myPoints(userId: string): Promise<MyPoints> {
    const [total, streak] = await Promise.all([
        supabase.rpc('my_points'),
        supabase.from('member_streaks').select('current_streak').eq('user_id', userId).maybeSingle(),
    ]);
    if (total.error) throw total.error;
    const points = total.data[0]?.total ?? 0;
    return { points, streak: streak.data?.current_streak ?? 0 };
}

// The last feed and unfinished posts stay on the phone, and go at sign-out.
const SAVED = 'pb-saved:';
export const saved = {
    async read<T>(key: string): Promise<T | null> {
        try { const text = await AsyncStorage.getItem(SAVED + key); return text ? JSON.parse(text) as T : null; } catch { return null; }
    },
    write: (key: string, value: unknown) => AsyncStorage.setItem(SAVED + key, JSON.stringify(value)).catch(() => undefined),
    remove: (key: string) => AsyncStorage.removeItem(SAVED + key).catch(() => undefined),
    async clear() {
        const keys = (await AsyncStorage.getAllKeys()).filter(key => key.startsWith(SAVED));
        if (keys.length) await AsyncStorage.multiRemove(keys);
    },
};
